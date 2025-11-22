export interface CityResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country: string;
  timezone: string;
  country_code?: string;
}

export interface WeatherDataPoint {
  time: string; // ISO string
  timestamp: number;
  temperature_2m: number;
  relative_humidity_2m: number;
  dew_point_2m: number;
  wind_speed_10m: number;
  absolute_humidity?: number; // Calculated
}

export interface WeatherResponse {
  latitude: number;
  longitude: number;
  timezone: string;
  hourly: {
    time: string[];
    temperature_2m: number[];
    relative_humidity_2m: number[];
    dew_point_2m: number[];
    wind_speed_10m: number[];
  };
}

export interface GeoCodingResponse {
  results?: CityResult[];
}
