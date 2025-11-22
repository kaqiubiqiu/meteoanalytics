import { CityResult, GeoCodingResponse, WeatherResponse } from '../types';

const GEOCODING_API = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_API = "https://archive-api.open-meteo.com/v1/archive";

export const searchCity = async (name: string): Promise<CityResult[]> => {
  if (!name || name.length < 2) return [];
  
  try {
    // Removed language=en to allow matching native names (e.g., Chinese characters).
    // Open-Meteo defaults to returning the international (English) name for the result,
    // which satisfies the requirement for English display.
    const url = `${GEOCODING_API}?name=${encodeURIComponent(name)}&count=5&format=json`;
    const response = await fetch(url);
    const data: GeoCodingResponse = await response.json();
    return data.results || [];
  } catch (error) {
    console.error("Failed to search city", error);
    return [];
  }
};

export const fetchHistoricalWeather = async (
  lat: number,
  lon: number,
  startDate: string, // YYYY-MM-DD
  endDate: string,   // YYYY-MM-DD
  timezone: string
): Promise<WeatherResponse | null> => {
  try {
    const params = new URLSearchParams({
      latitude: lat.toString(),
      longitude: lon.toString(),
      start_date: startDate,
      end_date: endDate,
      hourly: "temperature_2m,relative_humidity_2m,dew_point_2m,wind_speed_10m",
      timezone: timezone,
      wind_speed_unit: "ms" // Explicitly request m/s
    });

    const response = await fetch(`${WEATHER_API}?${params.toString()}`);
    if (!response.ok) throw new Error("Weather data fetch failed");
    return await response.json();
  } catch (error) {
    console.error("Failed to fetch weather data", error);
    return null;
  }
};