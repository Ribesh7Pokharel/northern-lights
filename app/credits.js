// The data sources. GeoNames and Open-Meteo must be credited on every page that uses them.
export default function Credits(){
  return <p className="fine">Aurora activity: <a href="https://www.swpc.noaa.gov/">NOAA Space Weather Prediction Center</a>. Cloud: <a href="https://open-meteo.com/">Open-Meteo</a> (CC BY 4.0), with typical values from ERA5, 2016–2025. Towns: <a href="https://www.geonames.org/">GeoNames</a> (CC BY 4.0). Magnetic field: IGRF-14. Visits are counted with Vercel Web Analytics, without cookies.</p>;
}
