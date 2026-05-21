import { AnimatePresence, motion } from 'framer-motion'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import ClickSpark from './components/reactbits/ClickSpark'
import HomePage from './pages/HomePage'
import ResultPage from './pages/ResultPage'
import './App.css'

function App() {
  const location = useLocation()

  return (
    <ClickSpark
      sparkColor="#f1a98f"
      sparkSize={18}
      sparkRadius={34}
      sparkCount={12}
      duration={560}
      extraScale={1.3}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${location.pathname}${location.search}`}
          className="route-stage"
          initial={{ opacity: 0, y: 22, filter: 'blur(12px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -18, filter: 'blur(8px)' }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <Routes location={location}>
            <Route path="/" element={<HomePage />} />
            <Route path="/result" element={<ResultPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </motion.div>
      </AnimatePresence>
    </ClickSpark>
  )
}

export default App
