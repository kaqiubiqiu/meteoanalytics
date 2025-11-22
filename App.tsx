import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { searchCity, fetchHistoricalWeather } from './services/api';
import { processWeatherData, formatDateForDisplay, formatXAxis, downloadCSV, getRandomInitialCity } from './utils/helpers';
import { CityResult, WeatherDataPoint } from './types';
import MapComponent from './components/MapComponent';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area, ReferenceLine, Label } from 'recharts';
import { CHART_COLORS } from './constants';

// Icons
const SearchIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
);
const CalendarIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
);
const DownloadIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
);
const InfoIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
);

// Extract Clock to separate component to prevent re-rendering the whole App every second
const Clock = () => {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="text-sm text-gray-500 font-medium hidden sm:block">
       {time.toLocaleString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute:'2-digit', second:'2-digit' })}
    </div>
  );
};

const App: React.FC = () => {
  // --- State ---
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<CityResult[]>([]);
  const [selectedCity, setSelectedCity] = useState<CityResult | null>(null);
  
  // Date State
  const today = useMemo(() => new Date(), []);
  // Default last 7 days
  const [startDate, setStartDate] = useState<string>(formatDateForDisplay(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)));
  const [endDate, setEndDate] = useState<string>(formatDateForDisplay(today));
  
  const [weatherData, setWeatherData] = useState<WeatherDataPoint[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showFormula, setShowFormula] = useState(false);

  // --- Effects ---

  // Initial Random City
  useEffect(() => {
    const randomCity = getRandomInitialCity();
    setSelectedCity(randomCity);
  }, []);

  // Fetch Weather when City or Dates change
  useEffect(() => {
    if (!selectedCity) return;
    
    const fetchData = async () => {
      setIsLoading(true);
      const result = await fetchHistoricalWeather(
        selectedCity.latitude,
        selectedCity.longitude,
        startDate,
        endDate,
        selectedCity.timezone
      );
      if (result) {
        setWeatherData(processWeatherData(result));
      }
      setIsLoading(false);
    };

    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCity, startDate, endDate]);

  // --- Handlers ---

  const handleSearchChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    if (val.length > 2) {
      const results = await searchCity(val);
      setSuggestions(results);
    } else {
      setSuggestions([]);
    }
  };

  const handleCitySelect = (city: CityResult) => {
    setSelectedCity(city);
    setQuery(""); 
    setSuggestions([]);
  };

  const handleStartDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newStart = e.target.value;
    setStartDate(newStart);
    
    // Auto adjust end date: Start + 7 days, but not later than today
    const startObj = new Date(newStart);
    const nextWeek = new Date(startObj);
    nextWeek.setDate(startObj.getDate() + 7);
    
    const todayObj = new Date();
    const finalEnd = nextWeek > todayObj ? todayObj : nextWeek;
    
    setEndDate(formatDateForDisplay(finalEnd));
  };

  const handleEndDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newEnd = e.target.value;
    setEndDate(newEnd);
    
    if (newStartEarlierThanEnd(startDate, newEnd)) {
       // If end is before start, move start to end
       setStartDate(newEnd);
    }
  };

  const newStartEarlierThanEnd = (start: string, end: string) => {
    return new Date(end) < new Date(start);
  };

  const handleDownloadCSV = () => {
    if (selectedCity && weatherData.length > 0) {
      downloadCSV(weatherData, selectedCity.name, "Open-Meteo");
    }
  };

  // --- Render Helpers ---

  // Calculate duration for X Axis formatting
  const durationHours = useMemo(() => {
    if (weatherData.length === 0) return 0;
    const first = weatherData[0].timestamp;
    const last = weatherData[weatherData.length - 1].timestamp;
    return (last - first) / (1000 * 60 * 60);
  }, [weatherData]);

  // Helper for coordinates display
  const formatCoord = (val: number, type: 'lat' | 'lon') => {
    const absVal = Math.abs(val).toFixed(4);
    if (type === 'lat') return `${absVal}° ${val >= 0 ? 'N' : 'S'}`;
    return `${absVal}° ${val >= 0 ? 'E' : 'W'}`;
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white/90 backdrop-blur-md p-3 border border-gray-200 shadow-lg rounded-lg text-xs">
          <p className="font-bold mb-1 text-gray-700">{new Date(label).toLocaleString()}</p>
          {payload.map((entry: any, index: number) => (
            <div key={index} style={{ color: entry.color }} className="flex items-center gap-2">
               <span className="w-2 h-2 rounded-full" style={{backgroundColor: entry.color}}></span>
               <span>{entry.name}: {entry.value} {entry.unit}</span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  const renderChartHeader = (title: string) => {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    
    // Parse YYYY-MM-DD manually to avoid timezone offset issues with Date objects
    const [startYear, startMonth] = startDate.split('-').map(Number);
    const [endYear, endMonth] = endDate.split('-').map(Number);
    
    // month in split is 1-12, array is 0-11
    const sMonthName = months[startMonth - 1];
    const eMonthName = months[endMonth - 1];
    
    let label = "";
    if (startYear === endYear) {
        if (startMonth === endMonth) {
            label = `${sMonthName} ${startYear}`;
        } else {
            label = `${sMonthName} - ${eMonthName} ${startYear}`;
        }
    } else {
        label = `${sMonthName} ${startYear} - ${eMonthName} ${endYear}`;
    }

    return (
      <div className="flex justify-between items-end mb-4 px-2">
         <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">{title}</h3>
         <span className="text-xs text-gray-400 font-medium">
           {label}
         </span>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#f5f5f7] text-gray-900 pb-20">
      {/* Top Bar */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
             <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center text-white font-bold">M</div>
             <h1 className="font-bold text-lg tracking-tight">MeteoAnalytics Pro</h1>
          </div>
          <Clock />
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* Introduction */}
        <section className="text-center space-y-2">
           <h2 className="text-3xl font-bold text-gray-900">Historical Weather Analysis</h2>
           <p className="text-gray-500 max-w-2xl mx-auto">Analyze temperature, humidity, and dew point trends for any city worldwide. Data sourced from Open-Meteo.</p>
        </section>

        {/* Controls Section */}
        <section className="bg-white rounded-2xl shadow-sm border border-gray-200/60 p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Search */}
          <div className="relative lg:col-span-1">
            <label className="block text-xs font-bold text-gray-400 uppercase mb-1 ml-1">Location Search</label>
            <div className="relative group">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                <SearchIcon />
              </div>
              <input
                type="text"
                className="block w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-xl leading-5 bg-gray-50 placeholder-gray-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-black focus:border-transparent transition duration-150 ease-in-out text-black"
                placeholder="Search city (e.g., Vienna, Shanghai)"
                value={query}
                onChange={handleSearchChange}
              />
            </div>
            {/* Suggestions Dropdown */}
            {suggestions.length > 0 && (
              <ul className="absolute z-20 w-full bg-white border border-gray-200 rounded-xl mt-1 shadow-xl max-h-60 overflow-auto py-1">
                {suggestions.map((city) => (
                  <li
                    key={city.id}
                    onClick={() => handleCitySelect(city)}
                    className="px-4 py-2 hover:bg-gray-100 cursor-pointer flex flex-col"
                  >
                    <span className="text-sm font-semibold text-gray-800">{city.name}</span>
                    <span className="text-xs text-gray-500">{city.country} • {city.country_code}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Date Picker */}
          <div className="lg:col-span-2 flex flex-col sm:flex-row gap-4">
             <div className="flex-1">
               <label className="block text-xs font-bold text-gray-400 uppercase mb-1 ml-1">Start Date</label>
               <div className="relative">
                 <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                   <CalendarIcon />
                 </div>
                 <input 
                    type="date" 
                    value={startDate} 
                    max={formatDateForDisplay(today)}
                    onChange={handleStartDateChange}
                    className="block w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-xl bg-gray-50 text-black focus:ring-2 focus:ring-black focus:outline-none transition"
                 />
               </div>
             </div>
             <div className="flex-1">
               <label className="block text-xs font-bold text-gray-400 uppercase mb-1 ml-1">End Date</label>
               <div className="relative">
                 <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                   <CalendarIcon />
                 </div>
                 <input 
                    type="date" 
                    value={endDate} 
                    max={formatDateForDisplay(today)}
                    onChange={handleEndDateChange}
                    className="block w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-xl bg-gray-50 text-black focus:ring-2 focus:ring-black focus:outline-none transition"
                 />
               </div>
             </div>
          </div>
        </section>

        {/* Metadata & Map Grid */}
        {selectedCity && (
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Info Card */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-200/60 p-6 flex flex-col justify-between lg:col-span-1">
                    <div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-1">{selectedCity.name}</h2>
                        <p className="text-lg text-gray-500 mb-6">{selectedCity.country}</p>
                        
                        <div className="space-y-4">
                            <div className="flex justify-between items-center border-b border-gray-100 pb-2">
                                <span className="text-sm text-gray-400 font-medium">Latitude</span>
                                <span className="text-sm font-mono text-gray-800">{formatCoord(selectedCity.latitude, 'lat')}</span>
                            </div>
                            <div className="flex justify-between items-center border-b border-gray-100 pb-2">
                                <span className="text-sm text-gray-400 font-medium">Longitude</span>
                                <span className="text-sm font-mono text-gray-800">{formatCoord(selectedCity.longitude, 'lon')}</span>
                            </div>
                            <p className="text-[10px] text-gray-400 mt-1 italic text-right">
                                * (+) North/East, (-) South/West
                            </p>
                             <div className="flex justify-between items-center border-b border-gray-100 pb-2 mt-2">
                                <span className="text-sm text-gray-400 font-medium">Timezone</span>
                                <span className="text-sm text-gray-800">{selectedCity.timezone}</span>
                            </div>
                        </div>
                    </div>
                    <div className="mt-6 pt-4">
                         <button 
                            onClick={handleDownloadCSV}
                            disabled={weatherData.length === 0}
                            className="w-full flex items-center justify-center gap-2 bg-black hover:bg-gray-800 text-white font-semibold py-3 px-4 rounded-xl transition transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                         >
                             <DownloadIcon />
                             <span>Download CSV Report</span>
                         </button>
                    </div>
                </div>

                {/* Map Card */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-200/60 p-1 lg:col-span-2 h-[350px] overflow-hidden relative">
                    <MapComponent lat={selectedCity.latitude} lon={selectedCity.longitude} />
                    <div className="absolute top-4 right-4 bg-white/90 backdrop-blur px-3 py-1 rounded-full text-xs font-bold shadow-sm z-[400] border border-gray-200">
                        OSM
                    </div>
                </div>
            </section>
        )}

        {/* Charts Section */}
        {weatherData.length > 0 && (
            <section className="space-y-6">
                
                {/* Chart 1: Temp, Dew, RH */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-200/60 p-6">
                    {renderChartHeader("Temperature & Humidity Overview")}
                    <div className="h-[400px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={weatherData} margin={{ top: 10, right: 40, left: 10, bottom: 20 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                                <XAxis 
                                    dataKey="timestamp" 
                                    tickFormatter={(tick) => formatXAxis(tick, durationHours)} 
                                    stroke="#9ca3af" 
                                    tick={{fontSize: 11}}
                                    minTickGap={30}
                                />
                                <YAxis yAxisId="left" stroke="#9ca3af" tick={{fontSize: 11}} label={{ value: 'Temperature (°C)', angle: -90, position: 'insideLeft', style: { fill: '#9ca3af', fontSize: 11 } }} />
                                <YAxis 
                                    yAxisId="right" 
                                    orientation="right" 
                                    stroke="#9ca3af" 
                                    tick={{fontSize: 11}} 
                                    unit="%" 
                                    label={{ 
                                        value: 'RH (%)', 
                                        angle: 90, 
                                        position: 'insideRight', 
                                        style: { fill: '#9ca3af', fontSize: 11 } 
                                    }}
                                />
                                <Tooltip content={<CustomTooltip />} />
                                <Legend verticalAlign="top" height={36}/>
                                
                                <Line yAxisId="left" type="monotone" dataKey="temperature_2m" name="Temperature" stroke={CHART_COLORS.temp} strokeWidth={2} dot={false} unit="°C" />
                                <Line yAxisId="left" type="monotone" dataKey="dew_point_2m" name="Dew Point" stroke={CHART_COLORS.dewPoint} strokeWidth={2} dot={false} unit="°C" />
                                <Line yAxisId="right" type="monotone" dataKey="relative_humidity_2m" name="RH" stroke={CHART_COLORS.rh} strokeWidth={2} strokeDasharray="5 5" dot={false} unit="%" />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Chart 2: RH vs AH */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-200/60 p-6">
                    {renderChartHeader("Relative Humidity (RH) vs Absolute Humidity (AH)")}
                    <div className="h-[400px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={weatherData} margin={{ top: 10, right: 30, left: 10, bottom: 20 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                                <XAxis 
                                    dataKey="timestamp" 
                                    tickFormatter={(tick) => formatXAxis(tick, durationHours)} 
                                    stroke="#9ca3af" 
                                    tick={{fontSize: 11}}
                                    minTickGap={30}
                                />
                                <YAxis yAxisId="left" stroke={CHART_COLORS.rh} tick={{fontSize: 11}} label={{ value: 'RH (%)', angle: -90, position: 'insideLeft', style: { fill: CHART_COLORS.rh, fontSize: 11 } }} />
                                <YAxis yAxisId="right" orientation="right" stroke={CHART_COLORS.ah} tick={{fontSize: 11}} label={{ value: 'AH (g/m³)', angle: 90, position: 'insideRight', style: { fill: CHART_COLORS.ah, fontSize: 11 } }} />
                                <Tooltip content={<CustomTooltip />} />
                                <Legend verticalAlign="top" height={36}/>
                                
                                <Line yAxisId="left" type="monotone" dataKey="relative_humidity_2m" name="RH" stroke={CHART_COLORS.rh} strokeWidth={2} strokeDasharray="5 5" dot={false} unit="%" />
                                <Line yAxisId="right" type="monotone" dataKey="absolute_humidity" name="AH" stroke={CHART_COLORS.ah} strokeWidth={2} dot={false} unit="g/m³" />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Chart 3: Wind Speed */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-200/60 p-6">
                     {renderChartHeader("Wind Conditions")}
                    <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={weatherData} margin={{ top: 10, right: 30, left: 10, bottom: 20 }}>
                                <defs>
                                    <linearGradient id="colorWind" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor={CHART_COLORS.wind} stopOpacity={0.8}/>
                                    <stop offset="95%" stopColor={CHART_COLORS.wind} stopOpacity={0.1}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                                <XAxis 
                                    dataKey="timestamp" 
                                    tickFormatter={(tick) => formatXAxis(tick, durationHours)} 
                                    stroke="#9ca3af" 
                                    tick={{fontSize: 11}}
                                    minTickGap={30}
                                />
                                <YAxis stroke="#9ca3af" tick={{fontSize: 11}} label={{ value: 'Wind Speed (m/s)', angle: -90, position: 'insideLeft', style: { fill: '#9ca3af', fontSize: 11 } }} />
                                <Tooltip content={<CustomTooltip />} />
                                <Legend verticalAlign="top" height={36} />
                                <Area type="monotone" dataKey="wind_speed_10m" name="Wind Speed" stroke={CHART_COLORS.wind} fillOpacity={1} fill="url(#colorWind)" unit="m/s" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </section>
        )}

        {/* Footer / Formula Section */}
        <footer className="border-t border-gray-200 pt-8 mt-12">
            <div className="flex flex-col items-center space-y-4">
                <button 
                    onClick={() => setShowFormula(!showFormula)}
                    className="flex items-center gap-2 text-gray-500 hover:text-gray-900 transition text-sm font-medium"
                >
                    <InfoIcon />
                    <span>{showFormula ? 'Hide' : 'Show'} Absolute Humidity Calculation Method</span>
                </button>

                {showFormula && (
                    <div className="bg-white border border-gray-200 rounded-xl p-6 max-w-3xl w-full shadow-sm animate-fade-in">
                        <h4 className="font-bold text-gray-900 mb-3">Absolute Humidity (AH) Calculation</h4>
                        <p className="text-sm text-gray-600 mb-4">
                            Absolute humidity describes the water content of air and is expressed in grams per cubic meter (g/m³). 
                            It is derived from the Ideal Gas Law and the Tetens equation for saturation vapor pressure.
                        </p>
                        <div className="bg-gray-50 p-4 rounded-lg mb-4 font-mono text-sm text-gray-800 overflow-x-auto">
                           <p className="mb-2"><strong>Formula:</strong> AH = (C · P) / (273.15 + T)</p>
                           <p className="mb-2">Where Vapor Pressure (P) = P_sat · (RH / 100)</p>
                           <p>P_sat (Tetens) = 6.112 · exp((17.67 · T) / (T + 243.5))</p>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-gray-500">
                             <div>
                                 <span className="font-bold block text-gray-700">Variables:</span>
                                 <ul className="list-disc pl-4 space-y-1 mt-1">
                                     <li>T: Temperature (°C)</li>
                                     <li>RH: Relative Humidity (%)</li>
                                     <li>P_sat: Saturation Vapor Pressure (hPa)</li>
                                     <li>C: Constant approx 216.7 (Derived from gas constant for water vapor)</li>
                                 </ul>
                             </div>
                             <div>
                                 <span className="font-bold block text-gray-700">Units:</span>
                                 <ul className="list-disc pl-4 space-y-1 mt-1">
                                     <li>Result (AH) is in g/m³</li>
                                 </ul>
                             </div>
                        </div>
                    </div>
                )}
                
                <p className="text-xs text-gray-400 mt-4">
                    Data provided by Open-Meteo. Maps © OpenStreetMap contributors.
                </p>
            </div>
        </footer>

      </main>
    </div>
  );
};

export default App;