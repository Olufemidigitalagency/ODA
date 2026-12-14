'use client';

import { useState, useEffect } from 'react';
import { Navbar } from '../components/Navbar';
import { HeroSection } from '../components/HeroSection';
import { AboutSection } from '../components/AboutSection';
import { ServicesSection } from '../components/ServicesSection';
import { ProjectsSection } from '../components/ProjectsSection';
import { ReviewsSection } from '../components/ReviewsSection';
import { FooterSection } from '../components/FooterSection';
import { ClientVisionModal } from '../components/ClientVisionModal';
import { Project, Review } from '../lib/supabase/types';
import { fetchProjects, fetchReviews } from '../lib/data-store';
import { createClient } from '../lib/supabase/client';
import { subscribeToCmsUpdates } from '../lib/realtime-sync';

export default function Home() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [user, setUser] = useState<any>(null);

  // Vision Brief Modal
  const [isVisionModalOpen, setIsVisionModalOpen] = useState(false);

  // Initial Data Load & Real-Time Sync across Admin / Supabase / Tabs
  useEffect(() => {
    let active = true;

    async function loadProjects() {
      const projData = await fetchProjects();
      if (active) setProjects(projData);
    }

    async function loadReviews() {
      const revData = await fetchReviews();
      if (active) setReviews(revData.filter((r) => r.approved !== false));
    }

    loadProjects();
    loadReviews();

    const unsubscribe = subscribeToCmsUpdates({
      onProjectsChange: loadProjects,
      onReviewsChange: loadReviews,
    });

    // Check Supabase session
    const supabase = createClient();
    if (supabase) {
      supabase.auth.getUser().then(({ data }) => {
        if (active && data?.user) setUser(data.user);
      });
    }

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const handleSignOut = async () => {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
  };

  return (
    <main className="min-h-screen bg-white text-zinc-900 overflow-x-hidden selection:bg-black selection:text-white">
      {/* Glass Header */}
      <Navbar />

      {/* Hero Section */}
      <HeroSection />

      {/* About Section: Vision & Mission */}
      <AboutSection />

      {/* Services Scope: Photography, Videography, Graphic Design */}
      <ServicesSection />

      {/* Selected Works Portfolio */}
      <ProjectsSection projects={projects} />

      {/* Client Testimonials */}
      <ReviewsSection reviews={reviews} />

      {/* Footer & Inquiry CTA */}
      <FooterSection onOpenVisionModal={() => setIsVisionModalOpen(true)} />

      {/* Client Vision Questionnaire Modal */}
      <ClientVisionModal
        isOpen={isVisionModalOpen}
        onClose={() => setIsVisionModalOpen(false)}
      />
    </main>
  );
}
