import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudHail,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Snowflake,
  Sun,
  type LucideIcon,
} from 'lucide-react'

export type WeatherTheme = 'clear' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm'

/** How the icon moves (see .icon-* in index.css). */
export type IconMotion = 'sun' | 'moon' | 'cloud' | 'rain' | 'snow' | 'storm' | 'fog' | 'flake'

export interface WeatherInfo {
  label: string
  icon: LucideIcon
  theme: WeatherTheme
  motion: IconMotion
}

/** WMO weather interpretation codes as used by Open-Meteo. */
export function weatherInfo(code: number, isDay: boolean): WeatherInfo {
  switch (code) {
    case 0:
      return {
        label: 'Clear sky',
        icon: isDay ? Sun : Moon,
        theme: 'clear',
        motion: isDay ? 'sun' : 'moon',
      }
    case 1:
      return {
        label: 'Mainly clear',
        icon: isDay ? Sun : Moon,
        theme: 'clear',
        motion: isDay ? 'sun' : 'moon',
      }
    case 2:
      return {
        label: 'Partly cloudy',
        icon: isDay ? CloudSun : CloudMoon,
        theme: 'cloudy',
        motion: 'cloud',
      }
    case 3:
      return { label: 'Overcast', icon: Cloud, theme: 'cloudy', motion: 'cloud' }
    case 45:
      return { label: 'Fog', icon: CloudFog, theme: 'fog', motion: 'fog' }
    case 48:
      return { label: 'Rime fog', icon: CloudFog, theme: 'fog', motion: 'fog' }
    case 51:
    case 53:
    case 55:
      return { label: 'Drizzle', icon: CloudDrizzle, theme: 'rain', motion: 'rain' }
    case 56:
    case 57:
      return { label: 'Freezing drizzle', icon: CloudDrizzle, theme: 'rain', motion: 'rain' }
    case 61:
      return { label: 'Light rain', icon: CloudRain, theme: 'rain', motion: 'rain' }
    case 63:
      return { label: 'Rain', icon: CloudRain, theme: 'rain', motion: 'rain' }
    case 65:
      return { label: 'Heavy rain', icon: CloudRain, theme: 'rain', motion: 'rain' }
    case 66:
    case 67:
      return { label: 'Freezing rain', icon: CloudRain, theme: 'rain', motion: 'rain' }
    case 71:
      return { label: 'Light snow', icon: CloudSnow, theme: 'snow', motion: 'snow' }
    case 73:
      return { label: 'Snow', icon: CloudSnow, theme: 'snow', motion: 'snow' }
    case 75:
      return { label: 'Heavy snow', icon: CloudSnow, theme: 'snow', motion: 'snow' }
    case 77:
      return { label: 'Snow grains', icon: Snowflake, theme: 'snow', motion: 'flake' }
    case 80:
    case 81:
    case 82:
      return { label: 'Rain showers', icon: CloudRain, theme: 'rain', motion: 'rain' }
    case 85:
    case 86:
      return { label: 'Snow showers', icon: CloudSnow, theme: 'snow', motion: 'snow' }
    case 95:
      return { label: 'Thunderstorm', icon: CloudLightning, theme: 'storm', motion: 'storm' }
    case 96:
    case 99:
      return { label: 'Thunderstorm with hail', icon: CloudHail, theme: 'storm', motion: 'storm' }
    default:
      // Unknown/future codes degrade gracefully instead of breaking the card.
      return { label: 'Unknown conditions', icon: Cloud, theme: 'cloudy', motion: 'cloud' }
  }
}
