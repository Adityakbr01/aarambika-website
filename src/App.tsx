
import HomePage from './modules/home/pages/HomePage'
import { useMotionPrefs } from './hooks/useMotionPrefs'
import { useSmoothScroll } from './hooks/useSmoothScroll'

export default function App() {
  const { reducedMotion } = useMotionPrefs()
  useSmoothScroll(reducedMotion)





  return (
    <div className="app-shell">


      <HomePage />

    </div>
  )
}
