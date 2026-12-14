'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, Video, Palette, CheckCircle2 } from 'lucide-react';

export function ServicesSection() {
  const [activeService, setActiveService] = useState(0);

  const services = [
    {
      id: '01',
      title: 'PHOTOGRAPHY',
      icon: Camera,
      deliverables: [
        'Business & Brand Photos',
        'Event & Conference Photos',
        'Portrait & Team Headshots',
        'Marketing & Ad Photos',
        'Product & Studio Photos',
      ],
    },
    {
      id: '02',
      title: 'VIDEOGRAPHY',
      icon: Video,
      deliverables: [
        'Marketing & Ad Videos',
        'Event Highlight & Recap Videos',
        'Interview & Speaking Videos',
        'Product & Online Store Videos',
        'Social Media Videos & Reels',
        'Behind-the-Scenes Videos',
      ],
    },
    {
      id: '03',
      title: 'GRAPHIC DESIGN',
      icon: Palette,
      deliverables: [
        'Flyers & Promotional Posters',
        'Social Media Post & Slide Designs',
        'Logos & Brand Design',
        'Holiday & Special Event Designs',
        'Business Slides & Presentations',
        'Event & Ad Graphics',
      ],
    },
  ];

  return (
    <section id="services" className="py-24 px-6 md:px-12 bg-white relative border-t border-zinc-200/80">
      <div className="max-w-7xl mx-auto">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-16">
          <div>
            <span className="text-xs uppercase tracking-[0.3em] font-mono text-zinc-500 font-medium">OUR SCOPE OF SERVICES</span>
            <h2 className="text-4xl md:text-6xl font-black tracking-tighter uppercase text-zinc-900 mt-2">
              ONE MEDIA <br />
              <span className="text-zinc-400">PARTNER</span>
            </h2>
          </div>
          <p className="text-zinc-600 text-sm md:text-base max-w-md font-light leading-relaxed">
            Instead of managing scattered freelancers, ODA brings photography, videography, content creation, and graphic design together under one roof.
          </p>
        </div>

        {/* Desktop Grid Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Service Selector Tabs */}
          <div className="lg:col-span-5 space-y-4">
            {services.map((service, index) => {
              const Icon = service.icon;
              const isActive = activeService === index;

              return (
                <button
                  key={service.id}
                  onClick={() => setActiveService(index)}
                  className={`w-full text-left p-6 rounded-2xl transition-all duration-300 flex items-center justify-between group cursor-pointer border ${
                    isActive
                      ? 'bg-zinc-900 text-white border-zinc-900 shadow-xl shadow-zinc-900/10 scale-[1.02]'
                      : 'bg-zinc-50/80 border-zinc-200/80 hover:border-zinc-400 hover:bg-zinc-100/80 text-zinc-700'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <span className={`font-mono text-xs ${isActive ? 'text-zinc-400' : 'text-zinc-400'}`}>{service.id}</span>
                    <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-zinc-500 group-hover:text-zinc-900'}`} />
                    <h3 className={`font-bold text-sm md:text-base uppercase tracking-wider ${isActive ? 'text-white' : 'text-zinc-900'}`}>
                      {service.title}
                    </h3>
                  </div>

                  <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-white' : 'bg-transparent'}`} />
                </button>
              );
            })}
          </div>

          {/* Active Service Showcase Card */}
          <div className="lg:col-span-7">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeService}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.4 }}
                className="p-8 md:p-12 rounded-3xl border border-zinc-200/90 bg-[#fafafa] relative overflow-hidden shadow-[0_10px_40px_rgba(0,0,0,0.03)]"
              >
                <div className="flex items-center justify-between mb-6">
                  <span className="font-mono text-3xl md:text-5xl font-bold text-zinc-300">
                    {services[activeService].id}
                  </span>
                  <div className="p-3 rounded-2xl bg-white border border-zinc-200 text-zinc-900 shadow-sm">
                    {(() => {
                      const ActiveIcon = services[activeService].icon;
                      return <ActiveIcon className="w-6 h-6" />;
                    })()}
                  </div>
                </div>

                <div className="space-y-4 pt-6 border-t border-zinc-200">
                  <p className="text-xs uppercase tracking-widest font-mono text-zinc-500 font-medium">SCOPE & CAPABILITIES</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {services[activeService].deliverables.map((item, idx) => (
                      <div key={idx} className="flex items-center gap-2.5 text-xs md:text-sm text-zinc-700 font-light">
                        <CheckCircle2 className="w-4 h-4 text-zinc-900 shrink-0" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
