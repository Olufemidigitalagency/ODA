'use client';

import { motion, Variants } from 'framer-motion';

export function HeroSection() {
  const letters = [
    { char: 'O', src: '/logo-letter-o.png' },
    { char: 'D', src: '/logo-letter-d.png' },
    { char: 'A', src: '/logo-letter-a.png' },
  ];

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.15,
        delayChildren: 0.1,
      },
    },
  };

  const letterVariants: Variants = {
    hidden: {
      opacity: 0,
      y: 90,
      scale: 0.8,
      filter: 'blur(12px)',
    },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      filter: 'blur(0px)',
      transition: {
        type: 'spring',
        damping: 14,
        stiffness: 100,
      },
    },
  };

  return (
    <section id="top" className="relative min-h-screen pt-32 pb-20 px-6 md:px-12 flex flex-col justify-between overflow-hidden bg-white bg-noise">
      {/* Background Micro-Dot Grid */}
      <div className="absolute inset-0 bg-dots opacity-60 pointer-events-none" />

      {/* Ambient Pulsing Futuristic Radial Glow */}
      <motion.div
        animate={{
          scale: [1, 1.15, 1],
          opacity: [0.3, 0.5, 0.3],
        }}
        transition={{
          duration: 8,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[850px] h-[850px] bg-gradient-to-tr from-zinc-300/40 via-zinc-200/20 to-transparent rounded-full blur-[180px] pointer-events-none"
      />

      <div className="max-w-7xl mx-auto w-full flex-1 flex flex-col justify-center my-auto relative z-10">
        <div className="space-y-6">

          {/* Futuristic Block ODA Animation using Exact Logo Lettermarks */}
          <div className="relative inline-block py-2">
            <motion.h1
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className="flex items-end gap-2 sm:gap-3 md:gap-4 lg:gap-5 select-none"
            >
              {letters.map((item, index) => (
                <motion.div
                  key={index}
                  variants={letterVariants}
                  whileHover={{
                    y: -16,
                    scale: 1.05,
                    transition: { type: 'spring', stiffness: 300 },
                  }}
                  className="inline-block cursor-default"
                >
                  <img
                    src={item.src}
                    alt={item.char}
                    className="h-[5.5rem] sm:h-[8.5rem] md:h-[12.5rem] lg:h-[15.5rem] xl:h-[18rem] w-auto object-contain"
                  />
                </motion.div>
              ))}
            </motion.h1>

            {/* Futuristic Underline Scanning Laser Accent */}
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 1.2, delay: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="h-1.5 w-full bg-gradient-to-r from-zinc-900 via-zinc-400 to-zinc-900 rounded-full origin-left mt-2"
            />
          </div>

          {/* Description Subtitle */}
          <motion.div
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.8 }}
            className="space-y-2 pt-4 max-w-2xl"
          >
            <h2 className="text-zinc-900 text-lg md:text-xl font-bold uppercase tracking-wider font-mono">
              What is ODA?
            </h2>
            <p className="text-zinc-600 text-base md:text-xl font-light leading-relaxed">
              ODA (Olufemi Digital Agency) is a media agency that helps businesses and brands build a strong and professional presence online through quality visual media services.
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
