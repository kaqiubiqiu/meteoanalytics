import { CityResult, WeatherDataPoint, WeatherResponse } from "../types";

/**
 * Calculates Absolute Humidity (g/m³)
 * Using formula derived from Ideal Gas Law and Tetens equation for vapor pressure.
 * AH = (6.112 * e^((17.67 * T) / (T + 243.5)) * RH * 2.1674) / (273.15 + T)
 * 
 * T = Temperature in Celsius
 * RH = Relative Humidity in %
 */
export const calculateAbsoluteHumidity = (temp: number, rh: number): number => {
  const T = temp;
  const RH = rh;
  
  // Saturation Vapor Pressure (hPa) using Tetens formula
  const es = 6.112 * Math.exp((17.67 * T) / (T + 243.5));
  
  // Actual Vapor Pressure (hPa)
  const e = es * (RH / 100);
  
  // Absolute Humidity (g/m³)
  // Constant 216.7 is derived from (1000 g/kg * 100 Pa/hPa) / (461.5 J/(kg*K)) approximately
  // A common simplified constant is 2.1674 when P is in hPa and result in g/m^3, but let's use the standard expansion
  // AH = (e * 100) / (Rw * (T + 273.15)) * 1000
  // Rw = 461.5
  // AH = e * 10^5 / (461.5 * (T+273.15))
  // Simplified: AH ≈ 216.7 * e / (T + 273.15)
  
  const ah = (216.7 * e) / (T + 273.15);
  return parseFloat(ah.toFixed(2));
};

export const processWeatherData = (data: WeatherResponse): WeatherDataPoint[] => {
  const { hourly } = data;
  return hourly.time.map((t, i) => {
    const temp = hourly.temperature_2m[i];
    const rh = hourly.relative_humidity_2m[i];
    return {
      time: t,
      timestamp: new Date(t).getTime(),
      temperature_2m: temp,
      relative_humidity_2m: rh,
      dew_point_2m: hourly.dew_point_2m[i],
      wind_speed_10m: hourly.wind_speed_10m[i],
      absolute_humidity: calculateAbsoluteHumidity(temp, rh),
    };
  });
};

export const formatDateForDisplay = (date: Date): string => {
  return date.toISOString().split('T')[0];
};

export const formatXAxis = (timestamp: number, durationHours: number): string => {
  const date = new Date(timestamp);
  const hour = date.getHours();
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 || 12;

  if (durationHours <= 24) {
    return `${hour12} ${ampm}`;
  } else if (durationHours <= 48) {
    const day = date.getDate();
    return `${day}-${hour12} ${ampm}`;
  } else {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${months[date.getMonth()]} ${date.getDate()}`;
  }
};

export const downloadCSV = (
  data: WeatherDataPoint[],
  cityName: string,
  source: string
) => {
  const headers = [
    "Source",
    "City",
    "Date Time",
    "Temperature (C)",
    "Dew Point (C)",
    "Absolute Humidity (g/m3)",
    "Relative Humidity (%)",
    "Wind Speed (m/s)"
  ];

  const rows = data.map(row => [
    source,
    cityName,
    row.time,
    row.temperature_2m,
    row.dew_point_2m,
    row.absolute_humidity,
    row.relative_humidity_2m,
    row.wind_speed_10m
  ]);

  const csvContent = [
    headers.join(","),
    ...rows.map(e => e.join(","))
  ].join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `weather_data_${cityName}_${new Date().toISOString().slice(0,10)}.csv`);
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

// Random cities for initial load
export const getRandomInitialCity = (): CityResult => {
  const cities = [
    { id: 1, name: "London", latitude: 51.5074, longitude: -0.1278, country: "United Kingdom", timezone: "Europe/London" },
    { id: 2, name: "New York", latitude: 40.7128, longitude: -74.0060, country: "USA", timezone: "America/New_York" },
    { id: 3, name: "Tokyo", latitude: 35.6762, longitude: 139.6503, country: "Japan", timezone: "Asia/Tokyo" },
    { id: 4, name: "Paris", latitude: 48.8566, longitude: 2.3522, country: "France", timezone: "Europe/Paris" },
    { id: 5, name: "Sydney", latitude: -33.8688, longitude: 151.2093, country: "Australia", timezone: "Australia/Sydney" },
  ];
  return cities[Math.floor(Math.random() * cities.length)];
};