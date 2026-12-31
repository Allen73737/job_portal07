import React, { useState, useEffect, useCallback, useRef, useMemo, memo } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { getTheme } from './theme';
import { FaBriefcase, FaFacebookF, FaTwitter, FaLinkedinIn, FaSearch, FaArrowUp } from 'react-icons/fa';
import { FiSun, FiMoon } from 'react-icons/fi';
import { Link, useLocation } from 'react-router-dom';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence, useScroll, useMotionValueEvent, useTransform, useVelocity, useSpring, useMotionValue } from 'framer-motion';
import AIHeadhunter from "./components/Job/AIHeadhunter";
import JobSeekerMenu from "./components/Job/JobSeekerMenu";
import EmployerMenu from "./components/Employer/EmployerMenu";
import InteractiveParticles from "./components/InteractiveParticles";

// Tooltip removed for performance.
// 3. Magnetic Physics Navigation Links
const springConfig = { type: "spring", stiffness: 150, damping: 15, mass: 0.1 };
const MagneticLink = memo(function MagneticLink({ children, to, className, onClick }) {
  const ref = useRef(null);
  const rectRef = useRef(null);
  
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  
  const springX = useSpring(mouseX, springConfig);
  const springY = useSpring(mouseY, springConfig);

  const handleMouseEnter = useCallback(() => {
    if (ref.current) {
      rectRef.current = ref.current.getBoundingClientRect();
    }
  }, []);

  const handleMouse = useCallback((e) => {
    if (!rectRef.current && ref.current) {
      rectRef.current = ref.current.getBoundingClientRect();
    }
    if (!rectRef.current) return;
    const { clientX, clientY } = e;
    const { height, width, left, top } = rectRef.current;
    const middleX = clientX - (left + width / 2);
    const middleY = clientY - (top + height / 2);
    mouseX.set(middleX * 0.15);
    mouseY.set(middleY * 0.15);
  }, [mouseX, mouseY]);

  const reset = useCallback(() => {
    mouseX.set(0);
    mouseY.set(0);
    rectRef.current = null;
  }, [mouseX, mouseY]);

  if (onClick && !to) {
    return (
      <motion.button
        ref={ref}
        onMouseEnter={handleMouseEnter}
        onMouseMove={handleMouse}
        onMouseLeave={reset}
        style={{ x: springX, y: springY, willChange: 'transform' }}
        className={className}
        onClick={onClick}
      >
        {children}
      </motion.button>
    );
  }

  return (
    <motion.div
      ref={ref}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouse}
      onMouseLeave={reset}
      style={{ x: springX, y: springY, willChange: 'transform' }}
    >
      <Link to={to} className={className}>
        {children}
      </Link>
    </motion.div>
  );
});

// 4. Interactive Scroll-Progress Ring
const ScrollProgress = memo(function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scrollToTop = useCallback(() => window.scrollTo({ top: 0, behavior: 'smooth' }), []);

  return (
    <motion.button
      onClick={scrollToTop}
      className="fixed bottom-8 right-8 z-[90] w-14 h-14 rounded-full bg-white/10 dark:bg-slate-900/50 backdrop-blur-xl shadow-2xl flex items-center justify-center border border-white/20 group hover:scale-110 transition-transform hidden md:flex"
      initial={{ opacity: 0, y: 50 }}
      animate={{ opacity: 1, y: 0 }}
      whileTap={{ scale: 0.9 }}
      style={{ willChange: 'transform' }}
    >
      <svg className="w-14 h-14 transform -rotate-90 absolute" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="46" className="stroke-slate-200/20 dark:stroke-slate-800/50" strokeWidth="4" fill="none" />
        <motion.circle
          cx="50" cy="50" r="46"
          className="stroke-primary-500"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
          style={{ pathLength: scrollYProgress }}
        />
      </svg>
      <div className="text-primary-500 opacity-0 group-hover:opacity-100 transition-opacity absolute">
        <FaArrowUp size={20} />
      </div>
    </motion.button>
  );
});

// 5. Contextual "Frosted Glass" Toast Notifications
const Toast = memo(function Toast({ message, isVisible }) {
  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: -50, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.9 }}
          className="fixed top-28 left-1/2 -translate-x-1/2 z-[1000] px-6 py-3 bg-white/80 dark:bg-slate-900/80 backdrop-blur-2xl border border-primary-500/20 shadow-[0_20px_50px_rgba(37,99,235,0.2)] rounded-full flex items-center space-x-3 pointer-events-none"
          style={{ willChange: 'transform, opacity' }}
        >
          <div className="w-2 h-2 rounded-full bg-primary-500 animate-pulse shadow-[0_0_10px_rgba(59,130,246,1)]" />
          <span className="font-bold text-slate-800 dark:text-white tracking-wide">{message}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
});

// Extracted Nav Spotlight to prevent GlobalLayout from re-rendering (optimized using CSS Custom Properties)
function NavSpotlight() {
  const navRef = useRef(null);
  const spotlightRef = useRef(null);
  const rectRef = useRef(null);

  const handleNavMouseEnter = useCallback(() => {
    if (navRef.current) {
      rectRef.current = navRef.current.getBoundingClientRect();
    }
    if (spotlightRef.current) {
      spotlightRef.current.style.opacity = '1';
    }
  }, []);

  const handleNavMouseMove = useCallback((e) => {
    if (!rectRef.current && navRef.current) {
      rectRef.current = navRef.current.getBoundingClientRect();
    }
    if (rectRef.current && spotlightRef.current) {
      const x = e.clientX - rectRef.current.left;
      const y = e.clientY - rectRef.current.top;
      spotlightRef.current.style.setProperty('--mouse-x', `${x}px`);
      spotlightRef.current.style.setProperty('--mouse-y', `${y}px`);
    }
  }, []);

  const handleNavMouseLeave = useCallback(() => {
    if (spotlightRef.current) {
      spotlightRef.current.style.opacity = '0';
    }
    rectRef.current = null;
  }, []);

  return (
    <div 
      className="absolute inset-0 pointer-events-auto z-0 rounded-[inherit]"
      onMouseEnter={handleNavMouseEnter}
      onMouseMove={handleNavMouseMove}
      onMouseLeave={handleNavMouseLeave}
      ref={navRef}
    >
      <div 
        ref={spotlightRef}
        className="pointer-events-none absolute -inset-px transition-opacity duration-300 z-0 rounded-[inherit] opacity-0"
        style={{
          background: `radial-gradient(150px circle at var(--mouse-x, 0px) var(--mouse-y, 0px), rgba(37, 99, 235, 0.15), transparent 40%)`
        }}
      />
    </div>
  );
}

const GlobalNavbar = memo(function GlobalNavbar({ mode, toggleTheme, isNavExpanded, setIsNavExpanded }) {
  const { scrollY } = useScroll();
  const [isScrolled, setIsScrolled] = useState(false);

  useMotionValueEvent(scrollY, "change", (latest) => {
    setIsScrolled(latest > 50);
  });

  return (
    <div className="fixed top-0 left-0 right-0 z-[110] flex justify-center w-full pointer-events-none">
      <motion.nav
        onClick={() => setIsNavExpanded(!isNavExpanded)}
        initial={{ y: 0, opacity: 0 }}
        animate={{ 
          y: 0, 
          opacity: 1,
          width: isScrolled && !isNavExpanded ? '90%' : '100%',
          marginTop: isScrolled && !isNavExpanded ? '1rem' : '0',
          borderRadius: isScrolled && !isNavExpanded ? '9999px' : '0px',
        }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        style={{ 
          backdropFilter: "blur(20px)", 
          borderColor: isScrolled ? "rgba(59,130,246,0.3)" : "rgba(255,255,255,0.1)",
          WebkitBackdropFilter: "blur(20px)",
          willChange: 'transform, width, border-radius'
        }}
        className={`pointer-events-auto cursor-pointer shadow-lg transition-all duration-500 overflow-hidden relative ${mode === 'light' ? 'bg-white/80 border-slate-200/60 shadow-[0_4px_30px_rgba(59,130,246,0.08)]' : 'bg-slate-900/70'} backdrop-blur-2xl ${isScrolled && !isNavExpanded ? 'px-4 md:px-8 py-2 md:py-3 shadow-primary-500/10 border-b border-t border-x' : 'px-4 md:px-6 py-3 md:py-4 border-b border-b-transparent shadow-transparent'}`}
      >
        <NavSpotlight />
        <div className="relative z-10 flex justify-between items-center w-full pointer-events-none">
          <Link to="/" className="flex items-center space-x-2 md:space-x-3 cursor-pointer scale-90 md:scale-100 origin-left pointer-events-auto" data-tooltip="Go to Homepage" onClick={(e) => e.stopPropagation()}>
            <div className="w-8 h-8 md:w-10 md:h-10 bg-primary-600 rounded-xl md:rounded-2xl flex items-center justify-center text-white shadow-lg shadow-primary-600/30">
              <FaBriefcase className="text-sm md:text-xl" />
            </div>
            <span className="text-xl md:text-2xl font-bold text-slate-800 dark:text-white tracking-tight">
              JobPortal<span className="text-primary-600 dark:text-primary-400">.</span>
            </span>
          </Link>
        
        <div className="flex items-center space-x-3 md:space-x-8 scale-90 md:scale-100 origin-right pointer-events-auto" onClick={(e) => e.stopPropagation()}>
          <MagneticLink 
            onClick={toggleTheme} 
            className="p-2 text-slate-500 hover:text-primary-600 dark:text-slate-400 dark:hover:text-primary-400 transition-colors rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <AnimatePresence mode="wait">
              {mode === 'dark' ? (
                <motion.div key="sun" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.2 }}>
                  <FiSun size={24} />
                </motion.div>
              ) : (
                <motion.div key="moon" initial={{ rotate: 90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: -90, opacity: 0 }} transition={{ duration: 0.2 }}>
                  <FiMoon size={24} />
                </motion.div>
              )}
            </AnimatePresence>
          </MagneticLink>
          <MagneticLink to="/" className="hidden md:block font-bold text-slate-600 hover:text-primary-600 dark:text-slate-300 dark:hover:text-white transition-colors">
            Home
          </MagneticLink>
          <MagneticLink to="/j" className="hidden md:block font-bold text-slate-600 hover:text-primary-600 dark:text-slate-300 dark:hover:text-white transition-colors">
            Seeker Login
          </MagneticLink>
          <MagneticLink to="/e" className="hidden md:block font-bold text-slate-600 hover:text-primary-600 dark:text-slate-300 dark:hover:text-white transition-colors">
            Employer Login
          </MagneticLink>
          <MagneticLink to="/adl">
            <button className="premium-button-primary scale-90">
              Admin
            </button>
          </MagneticLink>
        </div>
        </div>

        {/* Mega Menu Expandable Section */}
        <AnimatePresence>
          {isNavExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.4, ease: "easeInOut" }}
              className="w-full overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="pt-4 md:pt-8 pb-4 border-t border-slate-200/40 dark:border-white/10 mt-3 md:mt-6 grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-8 px-2 md:px-4 cursor-default max-w-7xl mx-auto relative z-20">
                
                {/* Hero & Intro */}
                <div>
                  <h3 className="text-primary-600 dark:text-primary-400 font-bold mb-3 md:mb-5 uppercase tracking-widest text-[10px] md:text-xs">Introduction</h3>
                  <ul className="space-y-2 md:space-y-4">
                    <li><a href="/#hero" onClick={() => setIsNavExpanded(false)} className="text-xs md:text-sm text-slate-600 dark:text-slate-300 hover:text-primary-600 dark:hover:text-primary-400 transition-colors font-medium">Hero Area</a></li>
                    <li><a href="/#brands" onClick={() => setIsNavExpanded(false)} className="text-xs md:text-sm text-slate-600 dark:text-slate-300 hover:text-primary-600 dark:hover:text-primary-400 transition-colors font-medium">Trusted Brands</a></li>
                  </ul>
                </div>

                {/* Features */}
                <div>
                  <h3 className="text-primary-600 dark:text-primary-400 font-bold mb-3 md:mb-5 uppercase tracking-widest text-[10px] md:text-xs">Features</h3>
                  <ul className="space-y-2 md:space-y-4">
                    <li><a href="/#features" onClick={() => setIsNavExpanded(false)} className="text-xs md:text-sm text-slate-600 dark:text-slate-300 hover:text-primary-600 dark:hover:text-primary-400 transition-colors font-medium">Premium Job Matching</a></li>
                    <li><a href="/#features" onClick={() => setIsNavExpanded(false)} className="text-xs md:text-sm text-slate-600 dark:text-slate-300 hover:text-primary-600 dark:hover:text-primary-400 transition-colors font-medium">Smart Applicant Tracking</a></li>
                    <li><a href="/#features" onClick={() => setIsNavExpanded(false)} className="text-xs md:text-sm text-slate-600 dark:text-slate-300 hover:text-primary-600 dark:hover:text-primary-400 transition-colors font-medium">Executive Dashboard</a></li>
                  </ul>
                </div>

                {/* Pathways */}
                <div>
                  <h3 className="text-primary-600 dark:text-primary-400 font-bold mb-3 md:mb-5 uppercase tracking-widest text-[10px] md:text-xs">Get Started</h3>
                  <ul className="space-y-2 md:space-y-4">
                    <li><a href="/#pathway" onClick={() => setIsNavExpanded(false)} className="text-xs md:text-sm text-slate-600 dark:text-slate-300 hover:text-primary-600 dark:hover:text-primary-400 transition-colors font-medium">Choose Your Path</a></li>
                    <li><Link to="/j" onClick={() => setIsNavExpanded(false)} className="text-xs md:text-sm text-slate-600 dark:text-slate-300 hover:text-primary-600 dark:hover:text-primary-400 transition-colors font-medium">Job Seeker Login</Link></li>
                    <li><Link to="/e" onClick={() => setIsNavExpanded(false)} className="text-xs md:text-sm text-slate-600 dark:text-slate-300 hover:text-primary-600 dark:hover:text-primary-400 transition-colors font-medium">Employer Login</Link></li>
                  </ul>
                </div>

                {/* Quick Action */}
                <div>
                  <h3 className="text-primary-600 dark:text-primary-400 font-bold mb-3 md:mb-5 uppercase tracking-widest text-[10px] md:text-xs">Admin</h3>
                  <div className="p-3 md:p-5 rounded-xl md:rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                    <p className="text-[10px] md:text-sm text-slate-700 dark:text-slate-300 mb-2 md:mb-4 leading-relaxed">Authorized personnel only.</p>
                    <Link to="/adl" onClick={() => setIsNavExpanded(false)} className="inline-block text-[10px] md:text-sm font-bold text-white bg-slate-900 dark:bg-white dark:text-black py-1.5 md:py-2 px-3 md:px-4 rounded-lg hover:scale-105 transition-transform">Command Center &rarr;</Link>
                  </div>
                </div>

              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.nav>
    </div>
  );
});

function Preloader({ onComplete, mode }) {
  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: 0 }}
      transition={{ duration: 0.8, delay: 2.5, ease: "easeInOut" }}
      onAnimationComplete={onComplete}
      className={`fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden ${mode === 'dark' ? 'bg-[#0a0a0a]' : 'bg-slate-50'}`}
    >
      <div className="relative z-10 flex flex-col items-center">
        <div className="relative w-28 h-28 mb-6 flex items-center justify-center">
          {/* Holographic Glowing Rings */}
          <div className="absolute inset-0 rounded-full border-4 border-t-primary-500 border-r-transparent border-b-transparent border-l-transparent animate-spin-custom" />
          <div className="absolute inset-2 rounded-full border-2 border-dashed border-primary-500/30 animate-spin-reverse-custom" />
          
          <div className="w-16 h-16 bg-primary-600 rounded-2xl flex items-center justify-center text-white shadow-[0_0_40px_rgba(37,99,235,0.6)]">
            <FaBriefcase size={28} className="animate-pulse" />
          </div>
        </div>
        <span className={`text-4xl font-bold tracking-tight drop-shadow-lg ${mode === 'dark' ? 'text-white' : 'text-slate-900'}`}>
          JobPortal<span className="text-primary-600 dark:text-primary-400 drop-shadow-[0_0_15px_rgba(59,130,246,0.6)]">.</span>
        </span>
      </div>
    </motion.div>
  );
}

export default function GlobalLayout({ children }) {
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState(() => {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) return savedTheme;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const location = useLocation();

  // Dynamic Background Theming based on scroll
  const currentBg = mode === 'dark' ? "#0f172a" : "#f0f4f8";

  useEffect(() => {
    const html = document.documentElement;
    const link = document.querySelector("link[rel~='icon']") || document.createElement('link');
    link.rel = 'icon';
    document.getElementsByTagName('head')[0].appendChild(link);
    
    if (mode === 'dark') {
      html.classList.add('dark');
      localStorage.setItem('theme', 'dark');
      link.href = "data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🌙</text></svg>";
    } else {
      html.classList.remove('dark');
      localStorage.setItem('theme', 'light');
      link.href = "data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>☀️</text></svg>";
    }
  }, [mode]);

  const toggleTheme = () => {
    setMode((prev) => (prev === 'light' ? 'dark' : 'light'));
    showToast(`${mode === 'light' ? 'Dark' : 'Light'} Mode Activated`);
  };
  const theme = getTheme(mode);

  // Premium "Scale & Slide" Fluid Transition (Optimized: Removed heavy blur filter)
  const pageVariants = {
    initial: { opacity: 0, y: 40, scale: 0.98 },
    animate: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 150, damping: 22, mass: 0.8 } },
    exit: { opacity: 0, y: -30, scale: 0.98, transition: { duration: 0.3, ease: "easeInOut" } }
  };

  const [toastMsg, setToastMsg] = useState('');
  
  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

  const [isNavExpanded, setIsNavExpanded] = useState(false);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      
      <AnimatePresence>
        {loading && (
          <Preloader onComplete={() => setLoading(false)} mode={mode} />
        )}
      </AnimatePresence>
      
      {/* Job Seeker Navigation Menu */}
      {['/job', '/profile', '/editprofile', '/all-jobs', '/resume-studio', '/ap'].some(path => location.pathname.startsWith(path)) && (
        <JobSeekerMenu />
      )}
      
      {/* Employer Navigation Menu */}
      {['/d', '/job-post', '/applicant'].some(path => location.pathname.startsWith(path)) && (
        <EmployerMenu />
      )}
      <div className={`font-sans selection:bg-primary-200 selection:text-primary-900 dark:selection:bg-primary-800 dark:selection:text-white ${mode === 'dark' ? 'dark text-slate-100 bg-[#020617]' : 'text-slate-900 bg-[#e2e8f0]'}`}>
        
        <ScrollProgress />
        <Toast message={toastMsg} isVisible={!!toastMsg} />
        
        {/* Interactive Background Particles */}
        <InteractiveParticles mode={mode} />
 
        {/* Light Mode Ambient Gradient Orbs - Optimized using hardware-accelerated CSS keyframe animations */}
        {mode === 'light' && (
          <div className="fixed inset-0 z-[1] pointer-events-none overflow-hidden">
            <div
              className="absolute -top-[20%] -left-[10%] w-[60%] h-[60%] rounded-full bg-[radial-gradient(circle_at_center,rgba(96,165,250,0.08)_0%,rgba(125,211,252,0.05)_50%,transparent_70%)] animate-float-orb-1 will-change-transform transform-gpu"
            />
            <div
              className="absolute -bottom-[10%] -right-[10%] w-[50%] h-[50%] rounded-full bg-[radial-gradient(circle_at_center,rgba(167,139,250,0.07)_0%,rgba(129,140,248,0.04)_50%,transparent_70%)] animate-float-orb-2 will-change-transform transform-gpu"
            />
            <div
              className="absolute top-[30%] left-[40%] w-[30%] h-[30%] rounded-full bg-[radial-gradient(circle_at_center,rgba(103,232,249,0.05)_0%,rgba(96,165,250,0.03)_60%,transparent_70%)] animate-float-orb-3 will-change-transform transform-gpu"
            />
            {/* Subtle dot-grid pattern */}
            <div className="absolute inset-0 light-dot-grid opacity-40" />
          </div>
        )}
 
        <motion.div 
          style={{ backgroundColor: currentBg }} 
          className="relative z-20 min-h-screen flex flex-col shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
        >
          {/* Dark Mode Ambient Blue Overlay - Optimized using hardware-accelerated CSS keyframe animations */}
          {mode === 'dark' && location.pathname !== '/' && (
            <div className="fixed inset-0 z-[0] pointer-events-none overflow-hidden mix-blend-screen">
              <div className="absolute inset-0 bg-blue-900/20 mix-blend-color" />
              <div
                className="absolute -top-[20%] -right-[10%] w-[70%] h-[70%] rounded-full bg-[radial-gradient(circle_at_center,rgba(59,130,246,0.12)_0%,rgba(99,102,241,0.08)_50%,transparent_70%)] animate-float-orb-1 will-change-transform transform-gpu"
              />
              <div
                className="absolute -bottom-[20%] -left-[10%] w-[70%] h-[70%] rounded-full bg-[radial-gradient(circle_at_center,rgba(6,182,212,0.12)_0%,rgba(37,99,235,0.08)_50%,transparent_70%)] animate-float-orb-2 will-change-transform transform-gpu"
              />
            </div>
          )}

          {/* Global Navbar */}
          <GlobalNavbar 
            mode={mode} 
            toggleTheme={toggleTheme} 
            isNavExpanded={isNavExpanded} 
            setIsNavExpanded={setIsNavExpanded} 
          />

          {/* Main Content with Route Transitions */}
          <main className="flex-grow relative z-10 origin-center min-h-[75vh]">
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                variants={pageVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="w-full h-full"
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </main>

        </motion.div>

        {/* Global Footer */}
        <div className="relative z-10 w-full mt-auto">
          <motion.footer 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.1 }}
            variants={{
              hidden: { opacity: 0, y: 50 },
              visible: { opacity: 1, y: 0, transition: { staggerChildren: 0.15, type: 'spring', damping: 20, stiffness: 100 } }
            }}
            className={`w-full backdrop-blur-2xl border-t shadow-[0_-10px_40px_rgba(0,0,0,0.05)] dark:shadow-[0_-10px_40px_rgba(0,0,0,0.4)] text-slate-600 dark:text-slate-400 py-8 md:py-16 text-sm md:text-base overflow-hidden relative ${mode === 'light' ? 'bg-white/80 border-slate-200/60 shadow-[0_-4px_30px_rgba(59,130,246,0.08)]' : 'bg-slate-900/70 border-white/10'}`}
          >
          {/* Subtle glowing top border & ambient light */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[80%] h-px bg-gradient-to-r from-transparent via-primary-500/30 dark:via-primary-500/50 to-transparent" />
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[40%] h-[200px] bg-primary-500/5 dark:bg-primary-500/10 blur-[100px] pointer-events-none rounded-full" />

          <div className="max-w-[90rem] mx-auto px-4 md:px-12 grid grid-cols-1 md:grid-cols-4 gap-8 md:gap-12 relative z-10">
            <motion.div variants={{ hidden: { opacity: 0, y: 30 }, visible: { opacity: 1, y: 0, transition: { type: 'spring', damping: 20, stiffness: 100 } } }} className="space-y-5">
              <div className="flex items-center space-x-3 mb-6">
                <div className="w-10 h-10 bg-primary-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-primary-600/30">
                  <FaBriefcase size={20} />
                </div>
                <span className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">JobPortal.</span>
              </div>
              <p className="text-base leading-relaxed">
                Connecting the world's professionals to make them more productive and successful.
              </p>
              <div className="flex space-x-4 pt-4">
                {[FaFacebookF, FaTwitter, FaLinkedinIn].map((Icon, idx) => (
                  <motion.a 
                    key={idx}
                    href="#" 
                    whileHover={{ scale: 1.1, y: -3 }}
                    whileTap={{ scale: 0.95 }}
                    className="w-12 h-12 rounded-full bg-white dark:bg-gray-800 flex items-center justify-center text-gray-500 dark:text-gray-400 hover:bg-primary-600 hover:text-white dark:hover:bg-primary-600 transition-colors shadow-sm border border-gray-200 dark:border-gray-800"
                  >
                    <Icon size={20} />
                  </motion.a>
                ))}
              </div>
            </motion.div>
            
            <motion.div variants={{ hidden: { opacity: 0, y: 30 }, visible: { opacity: 1, y: 0, transition: { type: 'spring', damping: 20, stiffness: 100 } } }}>
              <h4 className="text-gray-900 dark:text-white font-bold mb-6 uppercase text-base tracking-wider">Corporate Office</h4>
              <ul className="space-y-4 text-base">
                <li className="flex items-center space-x-3"><span className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 shrink-0" /><span>Info Edge (India) Limited</span></li>
                <li className="flex items-center space-x-3"><span className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 shrink-0" /><span>B - 8, Sector - 132</span></li>
                <li className="flex items-center space-x-3"><span className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 shrink-0" /><span>Noida - 201304, India</span></li>
              </ul>
            </motion.div>
            
            <motion.div variants={{ hidden: { opacity: 0, y: 30 }, visible: { opacity: 1, y: 0, transition: { type: 'spring', damping: 20, stiffness: 100 } } }}>
              <h4 className="text-gray-900 dark:text-white font-bold mb-6 uppercase text-base tracking-wider">Quick Links</h4>
              <ul className="space-y-4 text-base">
                {[{name: 'Home', path: '/'}, {name: 'Job Seekers', path: '/j'}, {name: 'Employers', path: '/e'}].map((link, idx) => (
                  <li key={idx}>
                    <Link to={link.path} className="group flex items-center text-slate-600 dark:text-slate-400 hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
                      <span className="w-0 h-px bg-primary-600 dark:bg-primary-400 mr-0 group-hover:w-3 group-hover:mr-2 transition-all duration-300"></span>
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </motion.div>
            
            <motion.div variants={{ hidden: { opacity: 0, y: 30 }, visible: { opacity: 1, y: 0, transition: { type: 'spring', damping: 20, stiffness: 100 } } }}>
              <h4 className="text-gray-900 dark:text-white font-bold mb-6 uppercase text-base tracking-wider">Newsletter</h4>
              <div className="flex shadow-sm rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-primary-500 transition-all border border-gray-200 dark:border-gray-800">
                <input 
                  type="email" 
                  placeholder="Enter email" 
                  className="bg-white dark:bg-gray-800/50 border-none px-5 py-3 w-full text-base outline-none text-gray-900 dark:text-white"
                />
                <button className="bg-primary-600 hover:bg-primary-500 px-5 py-3 transition-colors shrink-0">
                  <FaSearch size={16} className="text-white" />
                </button>
              </div>
            </motion.div>
          </div>
          
          <motion.div 
            variants={{ hidden: { opacity: 0 }, visible: { opacity: 1, transition: { delay: 0.5 } } }}
            className="max-w-[90rem] mx-auto px-4 md:px-12 mt-10 md:mt-20 pt-6 md:pt-8 border-t border-gray-200 dark:border-gray-800 text-xs md:text-base flex flex-col md:flex-row justify-between items-center relative z-10 max-md:text-center max-md:gap-4"
          >
            <p>&copy; {new Date().getFullYear()} JobPortal. All rights reserved.</p>
            <p className="mt-2 md:mt-0 text-slate-500">Designed with <span className="animate-pulse inline-block">❤️</span> for premium professionals.</p>
          </motion.div>
          </motion.footer>
        </div>
        
        {/* Global AI Headhunter Widget */}
        <AIHeadhunter />
      </div>
    </ThemeProvider>
  );
}
