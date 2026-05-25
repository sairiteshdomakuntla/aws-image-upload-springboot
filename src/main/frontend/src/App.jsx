import './App.css'
import UserProfiles from './UserProfiles'
import { ToastProvider } from './Toast'

export default function App() {
  return (
    <ToastProvider>
      <div className="app">
        <UserProfiles />
      </div>
    </ToastProvider>
  )
}
