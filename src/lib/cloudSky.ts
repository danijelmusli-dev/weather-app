import { BackSide, BoxGeometry, Mesh, NodeMaterial, type Node } from 'three/webgpu'
import {
  Fn,
  If,
  Loop,
  cameraPosition,
  clamp,
  dot,
  exp,
  float,
  floor,
  fract,
  max,
  mix,
  modelViewProjection,
  normalize,
  positionWorld,
  smoothstep,
  sub,
  time,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'

/**
 * Only the clouds of three.js's SkyMesh (examples/jsm/objects/SkyMesh.js, MIT): the same
 * procedural cloud field (fbm noise, coverage carved from it, Beer-powder self-shadowing and a
 * silver lining), drawn on a transparent background so it can float over any sky.
 *
 * The atmosphere that SkyMesh paints around its clouds is deliberately left out.
 */
export class CloudSky extends Mesh {
  readonly cloudScale = uniform(0.00018)
  readonly cloudSpeed = uniform(0.00007)
  readonly cloudCoverage = uniform(0.5)
  readonly cloudDensity = uniform(0.9)
  readonly cloudElevation = uniform(0.6)

  constructor() {
    const material = new NodeMaterial()
    super(new BoxGeometry(1, 1, 1), material)

    // A hash that gives the same clouds on every GPU.
    const gradient = Fn(([i]: [Node<'vec2'>]) => {
      const p = fract(i.xyx.mul(vec3(0.1031, 0.103, 0.0973))).toVar()
      p.addAssign(dot(p, p.yzx.add(33.33)))
      return fract(p.xx.add(p.yz).mul(p.zy)).mul(2.0).sub(1.0)
    })

    const noise = Fn(([p]: [Node<'vec2'>]) => {
      const i = floor(p)
      const f = fract(p)
      const u = f
        .mul(f)
        .mul(f)
        .mul(f.mul(f.mul(6.0).sub(15.0)).add(10.0))
      const a = dot(gradient(i), f)
      const b = dot(gradient(i.add(vec2(1.0, 0.0))), f.sub(vec2(1.0, 0.0)))
      const c = dot(gradient(i.add(vec2(0.0, 1.0))), f.sub(vec2(0.0, 1.0)))
      const d = dot(gradient(i.add(vec2(1.0, 1.0))), f.sub(vec2(1.0, 1.0)))
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y).mul(1.6)
    })

    // Each octave drifts a little differently, so the clouds billow instead of sliding rigidly.
    const fbm = Fn(([position, drift]: [Node<'vec2'>, Node<'float'>]) => {
      const p = vec2(position).toVar()
      const result = float(0.0).toVar()
      const amplitude = float(1.0).toVar()
      Loop(4, () => {
        result.addAssign(amplitude.mul(noise(p)))
        amplitude.mulAssign(0.5)
        p.mulAssign(2.0)
        p.addAssign(drift)
      })
      return result
    })

    const colorNode = Fn(() => {
      const out = vec4(0.0, 0.0, 0.0, 0.0).toVar()
      const direction = normalize(positionWorld.sub(cameraPosition))

      If(direction.y.greaterThan(0.0).and(this.cloudCoverage.greaterThan(0.0)), () => {
        const elevation = mix(1.0, 0.1, this.cloudElevation)
        const cloudUV = direction.xz.div(direction.y.mul(elevation)).toVar()
        cloudUV.mulAssign(this.cloudScale)
        cloudUV.addAssign(time.mul(this.cloudSpeed))

        const evolve = time.mul(this.cloudSpeed).mul(300.0)
        const cloudNoise = fbm(cloudUV.mul(1000.0), evolve)
          .mul(0.7)
          .add(0.5)
          .clamp(0.0, 1.0)
          .toVar()

        // Large-scale variation: clear gaps next to dense banks.
        const region = noise(cloudUV.mul(300.0)).mul(0.37).add(0.5)
        const cov = clamp(this.cloudCoverage.add(region.sub(0.5).mul(0.6)), 0.0, 1.0)

        const threshold = sub(1.0, cov).toVar()
        const cloudMask = smoothstep(threshold, threshold.add(0.3), cloudNoise).toVar()
        cloudMask.mulAssign(smoothstep(0.0, this.cloudElevation.mul(0.06).add(0.03), direction.y))

        // Beer-powder self-shadow: thick cores are darker and bluer, thin edges glow.
        const depth = max(0.0, cloudNoise.sub(threshold)).toVar()
        const beer = exp(depth.mul(-4.0)).toVar()
        const powder = sub(1.0, beer.mul(beer))
        const lit = beer.mul(powder).mul(2.6).clamp(0.0, 1.0)
        const edge = cloudMask.mul(sub(1.0, cloudMask)).mul(4.0)
        const shadow = vec3(0.56, 0.63, 0.76)
        const sunlit = vec3(1.0, 1.0, 1.0)
        const rgb = mix(shadow, sunlit, mix(0.35, 1.0, lit)).add(edge.mul(0.12))

        // Beer's law: density sets how solid the cloud becomes.
        const alpha = sub(1.0, exp(depth.mul(this.cloudDensity).mul(-12.0)))
          .mul(cloudMask.greaterThan(0.0).select(1.0, 0.0))
          .toVar()
        out.assign(vec4(rgb, alpha))
      })
      return out
    })()

    const vertexNode = Fn(() => {
      const position = (modelViewProjection as Node<'vec4'>).toVar()
      position.z.assign(position.w) // pinned to the far plane: always behind everything
      return position
    })()

    material.side = BackSide
    material.transparent = true
    material.depthWrite = false
    material.fog = false
    material.vertexNode = vertexNode
    material.colorNode = colorNode
  }
}
