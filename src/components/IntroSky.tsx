import { useEffect, useRef } from 'react'
import { COVER_START, coverAt } from '../lib/intro'

/** Render at this fraction of the screen's pixels: clouds are soft, and it keeps the GPU cool. */
const RESOLUTION = 0.7

/** Must match the opacity transition of .intro-sky. */
const FADE_MS = 900

interface IntroSkyProps {
  /** False once the intro is over: the sky fades out, then everything is released. */
  active: boolean
}

/**
 * A real sky for the opening: three.js's procedural SkyMesh, with its own drifting, billowing
 * clouds. Loaded on demand (three.js is large) and drawn only while the intro plays. If the
 * browser cannot draw it, the canvas stays empty and the title simply shows over the page's sky.
 */
export default function IntroSky({ active }: IntroSkyProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const releaseRef = useRef<() => void>(() => {})

  // Once the intro is over the sky fades out (CSS), and the GPU is released after the fade.
  useEffect(() => {
    if (active) return
    const timer = window.setTimeout(() => releaseRef.current(), FADE_MS + 100)
    return () => window.clearTimeout(timer)
  }, [active])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let stopped = false
    let released = false
    let release = () => {}

    void (async () => {
      try {
        const THREE = await import('three/webgpu')
        const { SkyMesh } = await import('three/addons/objects/SkyMesh.js')
        if (stopped) return

        const renderer = new THREE.WebGPURenderer({ canvas, antialias: false })
        await renderer.init()
        if (stopped) {
          renderer.dispose()
          return
        }
        renderer.toneMapping = THREE.ACESFilmicToneMapping
        renderer.toneMappingExposure = 0.36

        const scene = new THREE.Scene()
        const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1000)
        const sky = new SkyMesh()
        sky.scale.setScalar(10000)
        sky.turbidity.value = 3.5
        sky.rayleigh.value = 3
        sky.mieCoefficient.value = 0.005
        sky.mieDirectionalG.value = 0.8
        sky.cloudScale.value = 0.00018
        sky.cloudSpeed.value = 0.00007
        sky.cloudDensity.value = 0.55
        sky.cloudElevation.value = 0.6
        sky.cloudCoverage.value = COVER_START
        // A sun well up in the sky, off to one side, so the clouds have bright rims and soft shadows.
        const sun = new THREE.Vector3().setFromSphericalCoords(
          1,
          THREE.MathUtils.degToRad(90 - 38),
          THREE.MathUtils.degToRad(150),
        )
        sky.sunPosition.value.copy(sun)
        sky.showSunDisc.value = 0
        scene.add(sky)

        const resize = () => {
          const { clientWidth: w, clientHeight: h } = canvas
          if (!w || !h) return
          renderer.setPixelRatio(RESOLUTION)
          renderer.setSize(w, h, false)
          camera.aspect = w / h
          camera.updateProjectionMatrix()
        }
        const observer = new ResizeObserver(resize)
        observer.observe(canvas)
        resize()

        const startedAt = performance.now()
        // Looking up and a little to one side, so the cloud deck stretches away overhead.
        const pitch = THREE.MathUtils.degToRad(34)
        renderer.setAnimationLoop(() => {
          const ms = performance.now() - startedAt
          sky.cloudCoverage.value = coverAt(ms)
          // The camera drifts slowly, as if the sky were sailing past.
          const yaw = THREE.MathUtils.degToRad(180 + 10 + ms * 0.0009)
          camera.rotation.set(pitch + Math.sin(ms * 0.0002) * 0.02, yaw, 0, 'YXZ')
          void renderer.render(scene, camera)
        })

        release = () => {
          if (released) return
          released = true
          observer.disconnect()
          renderer.setAnimationLoop(null)
          sky.geometry.dispose()
          ;(sky.material as { dispose: () => void }).dispose()
          renderer.dispose()
        }
        releaseRef.current = release
        if (stopped) release()
        canvas.dataset.ready = 'true'
      } catch {
        // No WebGPU or WebGL2: the intro simply plays without the sky.
        canvas.dataset.ready = 'failed'
      }
    })()

    return () => {
      stopped = true
      release()
      releaseRef.current = () => {}
    }
  }, [])

  return <canvas ref={canvasRef} className="intro-sky" data-active={active} aria-hidden />
}
