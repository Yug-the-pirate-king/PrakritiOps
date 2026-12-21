// Base template from Dishank.
// Krish: replace this with routing — `/citizen` -> <CitizenApp />, `/coordinator` -> your app.
// Example with react-router-dom:
//   <Route path="/citizen" element={<CitizenApp />} />
//   <Route path="/coordinator" element={<CoordinatorApp />} />
import CitizenApp from './citizen/CitizenApp.jsx'

export default function App() {
  return <CitizenApp />
}
