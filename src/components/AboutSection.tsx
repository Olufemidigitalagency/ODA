'use client';

import { motion } from 'framer-motion';
import { Eye, Target } from 'lucide-react';

export function AboutSection() {
  return (
    <section id="about" className="py-24 px-6 md:px-12 bg-[#fafafa] relative border-t border-zinc-200/80">
      <div className="max-w-7xl mx-auto">
        {/* Vision & Mission Split Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="p-8 md:p-12 rounded-3xl bg-white border border-zinc-200/90 shadow-[0_8px_30px_rgb(0,0,0,0.03)] hover:shadow-lg transition-all duration-300 relative overflow-hidden group"
          >
            <div className="flex items-center justify-between mb-6">
              <span className="text-xs font-mono uppercase tracking-widest text-zinc-500 font-medium">OUR VISION</span>
              <div className="p-2.5 rounded-xl bg-zinc-100 text-zinc-900 border border-zinc-200">
                <Eye className="w-5 h-5" />
              </div>
            </div>
            <h3 className="text-2xl font-black uppercase text-zinc-900 mb-4 tracking-tight">EXCELLENCE & RELIABILITY</h3>
            <p className="text-zinc-600 text-base font-light leading-relaxed">
              "To become a media agency known for excellence, professionalism, and reliability through quality visual services."
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="p-8 md:p-12 rounded-3xl bg-white border border-zinc-200/90 shadow-[0_8px_30px_rgb(0,0,0,0.03)] hover:shadow-lg transition-all duration-300 relative overflow-hidden group"
          >
            <div className="flex items-center justify-between mb-6">
              <span className="text-xs font-mono uppercase tracking-widest text-zinc-500 font-medium">OUR MISSION</span>
              <div className="p-2.5 rounded-xl bg-zinc-100 text-zinc-900 border border-zinc-200">
                <Target className="w-5 h-5" />
              </div>
            </div>
            <h3 className="text-2xl font-black uppercase text-zinc-900 mb-4 tracking-tight">REFINING IDEAS INTO REALITY</h3>
            <p className="text-zinc-600 text-base font-light leading-relaxed">
              "To help brands and businesses refine and bring their ideas into reality by providing quality media services that build a strong and professional online presence."
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
