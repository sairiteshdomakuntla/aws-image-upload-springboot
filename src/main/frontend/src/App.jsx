import { useState } from 'react'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import heroImg from './assets/hero.png'
import './App.css'
import axios from 'axios'

const userProfiles=()=>{
  const fetchUserProfiles=()=>{
    axios.get('http://localhost:8080/api/v1/user-profile').then(res=>{
      console.log(res);
    });
  }

  useEffect(()=>{
    fetchUserProfiles();
  }, []);

  return <h1>User Profiles</h1>
}

function App() {
  const [count, setCount] = useState(0)

  return (
    <div className="App">
      <UserProfiles />
    </div>
  )
}

export default App
