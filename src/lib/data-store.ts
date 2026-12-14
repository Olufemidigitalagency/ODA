import { createClient } from './supabase/client';
import { Project, Review } from './supabase/types';
import {
  extractOdaStoragePath,
  isSafeMediaUrl,
  validateFileMagicBytes,
  validateMediaFile,
} from './media-validation';
import { notifyCmsUpdate } from './realtime-sync';

export interface VisionQuestionnaire {
  id: string;
  client_name: string;
  email: string;
  phone?: string;
  brand_name?: string;
  services_requested: string[];
  vision_description: string;
  target_audience?: string;
  estimated_budget?: string;
  preferred_timeline?: string;
  status?: string;
  created_at?: string;
}

const ODA_PROJECTS_KEY = 'oda_projects_data_v5';
const ODA_REVIEWS_KEY = 'oda_reviews_data_v5';
const ODA_QUESTIONNAIRES_KEY = 'oda_questionnaires_data_v5';

function getLocalData<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const stored = localStorage.getItem(key);
    if (stored !== null) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        return parsed as T;
      }
    }
  } catch (e) {
    console.warn(`Error reading ${key} from localStorage`, e);
  }
  try {
    localStorage.setItem(key, JSON.stringify(fallback));
  } catch {
    // Ignore storage quota errors
  }
  return fallback;
}

function setLocalData<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.warn(`Error saving ${key} to localStorage`, e);
  }
}

function generateUUID(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      result.push(item);
    }
  }
  return result;
}

function dedupeProjects(items: Project[]): Project[] {
  const seenIds = new Set<string>();
  const seenSlugs = new Set<string>();
  const result: Project[] = [];
  for (const proj of items) {
    const normalizedSlug = proj.slug?.trim().toLowerCase();
    if (seenIds.has(proj.id)) continue;
    if (normalizedSlug && seenSlugs.has(normalizedSlug)) continue;
    seenIds.add(proj.id);
    if (normalizedSlug) seenSlugs.add(normalizedSlug);
    result.push(proj);
  }
  return result;
}

function sanitizeProjectUrls(project: Partial<Project>): void {
  if (project.image_url !== undefined && !isSafeMediaUrl(project.image_url)) {
    throw new Error('Cover image URL is invalid or uses an unsafe protocol.');
  }
  if (project.video_url) {
    if (!isSafeMediaUrl(project.video_url)) {
      throw new Error('Video URL is invalid or uses an unsafe protocol.');
    }
  }
  if (project.gallery_images) {
    for (const url of project.gallery_images) {
      if (!isSafeMediaUrl(url)) {
        throw new Error('One or more gallery image URLs are invalid.');
      }
    }
  }
}

function formatSupabaseWriteError(action: string, error: { message?: string; code?: string }): Error {
  const msg = error?.message || 'Unknown database error.';
  if (
    msg.toLowerCase().includes('row-level security') ||
    msg.toLowerCase().includes('permission denied') ||
    error?.code === '42501'
  ) {
    return new Error(
      `Cannot ${action}: database permission denied. Make sure Email Auth is enabled in Supabase and you are signed in with your Supabase Admin account.`
    );
  }
  return new Error(`Failed to ${action}: ${msg}`);
}

async function cleanupUnreferencedStoragePaths(
  supabase: NonNullable<ReturnType<typeof createClient>>,
  candidateUrls: Array<string | null | undefined>,
  stillReferencedUrls: Array<string | null | undefined>
): Promise<void> {
  const activePaths = new Set(
    stillReferencedUrls
      .filter((u): u is string => Boolean(u))
      .map((u) => extractOdaStoragePath(u))
      .filter((p): p is string => Boolean(p))
  );

  const pathsToDelete = Array.from(
    new Set(
      candidateUrls
        .filter((u): u is string => Boolean(u))
        .map((u) => extractOdaStoragePath(u))
        .filter((p): p is string => p !== null && !activePaths.has(p))
    )
  );

  if (pathsToDelete.length === 0) return;

  try {
    await supabase.storage.from('oda-assets').remove(pathsToDelete);
  } catch (e) {
    console.warn('Storage cleanup warning:', e);
  }
}

export const INITIAL_PROJECTS: Project[] = [
  {
    id: '10000000-0000-4000-a000-000000000001',
    title: 'LUXURY BRAND CAMPAIGN',
    slug: 'luxury-brand-campaign',
    category: 'Photography',
    description: 'High-fashion campaign photography and editorial portraiture for premium luxury lifestyle brand.',
    client_name: 'Maison Noir',
    year: '2025',
    image_url: 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?q=80&w=1600&auto=format&fit=crop',
    gallery_images: [
      'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?q=80&w=1600&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=1600&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=1600&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?q=80&w=1600&auto=format&fit=crop'
    ],
    tags: ['Brand Photography', 'Editorial Portraits', 'Commercial'],
    featured: true
  },
  {
    id: '10000000-0000-4000-a000-000000000002',
    title: 'CORPORATE HIGHLIGHTS FILM',
    slug: 'corporate-highlights-film',
    category: 'Videography',
    description: 'Cinematic event video highlights and executive talking head interviews for annual global tech summit.',
    client_name: 'Vortex Global',
    year: '2025',
    image_url: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=1600&auto=format&fit=crop',
    gallery_images: [
      'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=1600&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?q=80&w=1600&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?q=80&w=1600&auto=format&fit=crop'
    ],
    video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    tags: ['Event Highlights', 'Talking Head', 'Videography'],
    featured: true
  },
  {
    id: '10000000-0000-4000-a000-000000000003',
    title: 'BRAND IDENT & FLYER SYSTEM',
    slug: 'brand-ident-flyer-system',
    category: 'Graphic Design',
    description: 'Complete promotional flyer design system, presentation deck, and carousel graphics for product launch.',
    client_name: 'Nebula Labs',
    year: '2025',
    image_url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1600&auto=format&fit=crop',
    gallery_images: [
      'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1600&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1509631179647-0177331693ae?q=80&w=1600&auto=format&fit=crop'
    ],
    tags: ['Graphic Design', 'Flyers', 'Presentation Deck'],
    featured: true
  },
  {
    id: '10000000-0000-4000-a000-000000000004',
    title: 'BEHIND THE SCENES DOCUMENTARY',
    slug: 'behind-the-scenes-doc',
    category: 'Videography',
    description: 'Documentary style behind-the-scenes video production and social media video series.',
    client_name: 'Chronos Watchmakers',
    year: '2024',
    image_url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?q=80&w=1600&auto=format&fit=crop',
    gallery_images: [
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?q=80&w=1600&auto=format&fit=crop'
    ],
    video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    tags: ['Behind The Scenes', 'Social Media Video', 'Promotional'],
    featured: false
  },
  {
    id: '10000000-0000-4000-a000-000000000005',
    title: 'E-COMMERCE PRODUCT CATALOG',
    slug: 'e-commerce-product-catalog',
    category: 'Photography',
    description: 'Studio product photography and commercial campaign imagery optimized for online store conversion.',
    client_name: 'Aura Beauty',
    year: '2024',
    image_url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?q=80&w=1600&auto=format&fit=crop',
    gallery_images: [
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?q=80&w=1600&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?q=80&w=1600&auto=format&fit=crop'
    ],
    tags: ['Product Photography', 'E-Commerce', 'Commercial'],
    featured: true
  },
  {
    id: '10000000-0000-4000-a000-000000000006',
    title: 'SOCIAL MEDIA CAROUSELS',
    slug: 'social-media-carousels',
    category: 'Graphic Design',
    description: 'High-engagement social media carousel slide designs and seasonal promotional graphics.',
    client_name: 'Synthesis Media',
    year: '2025',
    image_url: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?q=80&w=1600&auto=format&fit=crop',
    gallery_images: [
      'https://images.unsplash.com/photo-1509631179647-0177331693ae?q=80&w=1600&auto=format&fit=crop'
    ],
    tags: ['Carousel Design', 'Social Media', 'Flyers'],
    featured: false
  }
];

export const INITIAL_REVIEWS: Review[] = [
  {
    id: 'e1d2c3b4-a5b6-7c8d-9e0f-1a2b3c4d5e6f',
    author_name: 'Evelyn Vance',
    author_role: 'Marketing Director, Maison Noir',
    author_avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=400&auto=format&fit=crop',
    content: 'ODA (Olufemi Digital Agency) is truly our one-stop media partner. Their Client Vision Questionnaire helped us organize our thoughts effortlessly, and the photography and video campaign exceeded our highest expectations.',
    rating: 5,
    approved: true
  },
  {
    id: 'f2e3d4c5-b6a7-8d9e-0f1a-2b3c4d5e6f7a',
    author_name: 'Marcus Thorne',
    author_role: 'Head of Communications, TechSummit',
    author_avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=400&auto=format&fit=crop',
    content: 'Having videography, photography, and graphic design delivered seamlessly by one team made our corporate event coverage stress-free. ODA understands before they create.',
    rating: 5,
    approved: true
  },
  {
    id: 'a3b4c5d6-e7f8-9a0b-1c2d-3e4f5a6b7c8d',
    author_name: 'Sora Takahashi',
    author_role: 'Founder, Aura Beauty',
    author_avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?q=80&w=400&auto=format&fit=crop',
    content: 'The product photos and campaign videos ODA produced elevated our online store presence immediately. Professionalism and reliability at its finest!',
    rating: 5,
    approved: true
  }
];

// ----------------------------------------------------
// PROJECTS DATA API (SUPABASE AUTHORITATIVE + LOCAL FALLBACK WHEN UNCONFIGURED)
// ----------------------------------------------------
export async function fetchProjects(): Promise<Project[]> {
  const supabase = createClient();

  if (supabase) {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('Supabase fetch projects warning:', error.message);
      return [];
    }

    return dedupeProjects((data || []) as Project[]);
  }

  return dedupeProjects(getLocalData<Project[]>(ODA_PROJECTS_KEY, INITIAL_PROJECTS));
}

export async function saveProjectToDatabase(newProject: Omit<Project, 'id'>): Promise<Project> {
  const cleanedGallery = Array.from(
    new Set((newProject.gallery_images && newProject.gallery_images.length > 0
      ? newProject.gallery_images
      : [newProject.image_url]
    ).filter(Boolean))
  );
  const projectPayload: Omit<Project, 'id'> = {
    ...newProject,
    title: newProject.title.trim(),
    client_name: newProject.client_name?.trim() || undefined,
    year: newProject.year?.trim() || '2025',
    description: newProject.description.trim(),
    gallery_images: cleanedGallery,
    video_url: newProject.video_url?.trim() || undefined,
  };

  sanitizeProjectUrls(projectPayload);

  const supabase = createClient();
  const projectId = generateUUID();

  if (supabase) {
    const baseSlug = (projectPayload.slug || 'project').trim().toLowerCase();
    const { data: existingWithSlug } = await supabase
      .from('projects')
      .select('id')
      .eq('slug', baseSlug)
      .maybeSingle();

    const uniqueSlug = existingWithSlug
      ? `${baseSlug}-${Date.now().toString(36)}`
      : baseSlug;

    const insertRow = {
      ...projectPayload,
      id: projectId,
      slug: uniqueSlug,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('projects')
      .insert([insertRow])
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        const retryRow = {
          ...insertRow,
          slug: `${baseSlug}-${generateUUID().slice(0, 6)}`,
        };
        const retry = await supabase
          .from('projects')
          .insert([retryRow])
          .select()
          .single();
        if (retry.error || !retry.data) {
          throw formatSupabaseWriteError('save project', retry.error || error);
        }
        notifyCmsUpdate('projects');
        return retry.data as Project;
      }
      throw formatSupabaseWriteError('save project', error);
    }

    notifyCmsUpdate('projects');
    return data as Project;
  }

  const current = getLocalData<Project[]>(ODA_PROJECTS_KEY, INITIAL_PROJECTS);
  const baseSlug = (projectPayload.slug || 'project').trim().toLowerCase();
  const uniqueSlug = current.some((p) => p.slug === baseSlug)
    ? `${baseSlug}-${Date.now().toString(36)}`
    : baseSlug;

  const created: Project = {
    ...projectPayload,
    id: projectId,
    slug: uniqueSlug,
    created_at: new Date().toISOString(),
  };
  setLocalData(ODA_PROJECTS_KEY, [created, ...current]);
  notifyCmsUpdate('projects');
  return created;
}

export async function updateProjectInDatabase(
  id: string,
  updatedFields: Partial<Project>
): Promise<Project | null> {
  const sanitizedFields: Partial<Project> = {
    ...updatedFields,
    ...(updatedFields.title !== undefined ? { title: updatedFields.title.trim() } : {}),
    ...(updatedFields.description !== undefined ? { description: updatedFields.description.trim() } : {}),
    ...(updatedFields.client_name !== undefined
      ? { client_name: updatedFields.client_name.trim() }
      : {}),
    ...(updatedFields.year !== undefined ? { year: updatedFields.year.trim() } : {}),
    ...(updatedFields.gallery_images !== undefined
      ? { gallery_images: Array.from(new Set(updatedFields.gallery_images.filter(Boolean))) }
      : {}),
    ...(updatedFields.video_url !== undefined
      ? { video_url: updatedFields.video_url ? updatedFields.video_url.trim() : undefined }
      : {}),
  };

  sanitizeProjectUrls(sanitizedFields);

  const supabase = createClient();
  if (supabase) {
    const { data: previous } = await supabase
      .from('projects')
      .select('image_url, gallery_images, video_url')
      .eq('id', id)
      .maybeSingle();

    const { data, error } = await supabase
      .from('projects')
      .update({
        ...sanitizedFields,
        video_url: sanitizedFields.video_url ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error || !data) {
      throw formatSupabaseWriteError('update project', error || { message: 'Project not found.' });
    }

    if (previous) {
      const { data: allProjects } = await supabase
        .from('projects')
        .select('image_url, gallery_images, video_url');

      const stillUsed = (allProjects || []).flatMap((p) => [
        p.image_url,
        ...(p.gallery_images || []),
        p.video_url,
      ]);
      const oldUrls = [
        previous.image_url,
        ...(previous.gallery_images || []),
        previous.video_url,
      ];
      await cleanupUnreferencedStoragePaths(supabase, oldUrls, stillUsed);
    }

    notifyCmsUpdate('projects');
    return data as Project;
  }

  const current = getLocalData<Project[]>(ODA_PROJECTS_KEY, INITIAL_PROJECTS);
  let updatedProj: Project | null = null;
  const updated = current.map((p) => {
    if (p.id === id) {
      updatedProj = { ...p, ...sanitizedFields };
      return updatedProj;
    }
    return p;
  });
  setLocalData(ODA_PROJECTS_KEY, updated);
  notifyCmsUpdate('projects');
  return updatedProj;
}

export async function deleteProjectFromDatabase(id: string): Promise<boolean> {
  const supabase = createClient();
  if (supabase) {
    const { data: target } = await supabase
      .from('projects')
      .select('image_url, gallery_images, video_url')
      .eq('id', id)
      .maybeSingle();

    const { data: deletedRows, error } = await supabase
      .from('projects')
      .delete()
      .eq('id', id)
      .select('id');

    if (error) {
      throw formatSupabaseWriteError('delete project', error);
    }

    if (!deletedRows || deletedRows.length === 0) {
      throw new Error(
        'Project could not be deleted from the database (not found or permission denied).'
      );
    }

    if (target) {
      const { data: remaining } = await supabase
        .from('projects')
        .select('image_url, gallery_images, video_url');

      const stillUsed = (remaining || []).flatMap((p) => [
        p.image_url,
        ...(p.gallery_images || []),
        p.video_url,
      ]);
      const removedUrls = [
        target.image_url,
        ...(target.gallery_images || []),
        target.video_url,
      ];
      await cleanupUnreferencedStoragePaths(supabase, removedUrls, stillUsed);
    }

    notifyCmsUpdate('projects');
    return true;
  }

  const current = getLocalData<Project[]>(ODA_PROJECTS_KEY, INITIAL_PROJECTS);
  const filtered = current.filter((p) => p.id !== id);
  setLocalData(ODA_PROJECTS_KEY, filtered);
  notifyCmsUpdate('projects');
  return true;
}

// ----------------------------------------------------
// REVIEWS DATA API (SUPABASE AUTHORITATIVE + LOCAL FALLBACK WHEN UNCONFIGURED)
// ----------------------------------------------------
export async function fetchReviews(): Promise<Review[]> {
  const supabase = createClient();

  if (supabase) {
    const { data, error } = await supabase
      .from('reviews')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('Supabase fetch reviews warning:', error.message);
      return [];
    }

    return dedupeById((data || []) as Review[]);
  }

  return dedupeById(getLocalData<Review[]>(ODA_REVIEWS_KEY, INITIAL_REVIEWS));
}

export async function saveReviewToDatabase(newReview: Omit<Review, 'id'>): Promise<Review> {
  if (newReview.author_avatar && !isSafeMediaUrl(newReview.author_avatar)) {
    throw new Error('Avatar URL is invalid or uses an unsafe protocol.');
  }

  const supabase = createClient();
  const reviewId = generateUUID();
  const reviewToSave = {
    ...newReview,
    id: reviewId,
    author_name: newReview.author_name.trim(),
    author_role: newReview.author_role.trim(),
    content: newReview.content.trim(),
    approved: newReview.approved ?? true,
    created_at: new Date().toISOString(),
  };

  if (supabase) {
    const { data, error } = await supabase
      .from('reviews')
      .insert([reviewToSave])
      .select()
      .single();

    if (error || !data) {
      throw formatSupabaseWriteError('save testimonial', error || { message: 'Unknown error.' });
    }

    notifyCmsUpdate('reviews');
    return data as Review;
  }

  const current = getLocalData<Review[]>(ODA_REVIEWS_KEY, INITIAL_REVIEWS);
  setLocalData(ODA_REVIEWS_KEY, [reviewToSave, ...current]);
  notifyCmsUpdate('reviews');
  return reviewToSave;
}

export async function updateReviewInDatabase(
  id: string,
  updatedFields: Partial<Review>
): Promise<Review | null> {
  if (updatedFields.author_avatar && !isSafeMediaUrl(updatedFields.author_avatar)) {
    throw new Error('Avatar URL is invalid or uses an unsafe protocol.');
  }

  const sanitizedFields: Partial<Review> = {
    ...updatedFields,
    ...(updatedFields.author_name !== undefined
      ? { author_name: updatedFields.author_name.trim() }
      : {}),
    ...(updatedFields.author_role !== undefined
      ? { author_role: updatedFields.author_role.trim() }
      : {}),
    ...(updatedFields.content !== undefined ? { content: updatedFields.content.trim() } : {}),
  };

  const supabase = createClient();
  if (supabase) {
    const { data: previous } = await supabase
      .from('reviews')
      .select('author_avatar')
      .eq('id', id)
      .maybeSingle();

    const { data, error } = await supabase
      .from('reviews')
      .update(sanitizedFields)
      .eq('id', id)
      .select()
      .single();

    if (error || !data) {
      throw formatSupabaseWriteError('update testimonial', error || { message: 'Testimonial not found.' });
    }

    if (previous?.author_avatar && previous.author_avatar !== data.author_avatar) {
      const { data: allReviews } = await supabase.from('reviews').select('author_avatar');
      const stillUsed = (allReviews || []).map((r) => r.author_avatar);
      await cleanupUnreferencedStoragePaths(supabase, [previous.author_avatar], stillUsed);
    }

    notifyCmsUpdate('reviews');
    return data as Review;
  }

  const current = getLocalData<Review[]>(ODA_REVIEWS_KEY, INITIAL_REVIEWS);
  let updatedReview: Review | null = null;
  const updated = current.map((r) => {
    if (r.id === id) {
      updatedReview = { ...r, ...sanitizedFields };
      return updatedReview;
    }
    return r;
  });
  setLocalData(ODA_REVIEWS_KEY, updated);
  notifyCmsUpdate('reviews');
  return updatedReview;
}

export async function deleteReviewFromDatabase(id: string): Promise<boolean> {
  const supabase = createClient();
  if (supabase) {
    const { data: target } = await supabase
      .from('reviews')
      .select('author_avatar')
      .eq('id', id)
      .maybeSingle();

    const { data: deletedRows, error } = await supabase
      .from('reviews')
      .delete()
      .eq('id', id)
      .select('id');

    if (error) {
      throw formatSupabaseWriteError('delete testimonial', error);
    }

    if (!deletedRows || deletedRows.length === 0) {
      throw new Error(
        'Testimonial could not be deleted from the database (not found or permission denied).'
      );
    }

    if (target?.author_avatar) {
      const { data: remaining } = await supabase.from('reviews').select('author_avatar');
      const stillUsed = (remaining || []).map((r) => r.author_avatar);
      await cleanupUnreferencedStoragePaths(supabase, [target.author_avatar], stillUsed);
    }

    notifyCmsUpdate('reviews');
    return true;
  }

  const current = getLocalData<Review[]>(ODA_REVIEWS_KEY, INITIAL_REVIEWS);
  const filtered = current.filter((r) => r.id !== id);
  setLocalData(ODA_REVIEWS_KEY, filtered);
  notifyCmsUpdate('reviews');
  return true;
}

// ----------------------------------------------------
// VISION QUESTIONNAIRE BRIEFS API
// ----------------------------------------------------
export async function fetchVisionQuestionnaires(): Promise<VisionQuestionnaire[]> {
  const supabase = createClient();

  if (supabase) {
    const { data, error } = await supabase
      .from('vision_questionnaires')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('Supabase fetch questionnaires warning:', error.message);
      return [];
    }

    return dedupeById((data || []) as VisionQuestionnaire[]);
  }

  return dedupeById(getLocalData<VisionQuestionnaire[]>(ODA_QUESTIONNAIRES_KEY, []));
}

export async function saveVisionQuestionnaire(
  data: Omit<VisionQuestionnaire, 'id'>
): Promise<boolean> {
  const supabase = createClient();
  const qId = generateUUID();
  const qToSave: VisionQuestionnaire = {
    ...data,
    id: qId,
    client_name: data.client_name.trim(),
    email: data.email.trim(),
    vision_description: data.vision_description.trim(),
    created_at: new Date().toISOString(),
  };

  if (supabase) {
    const { error } = await supabase.from('vision_questionnaires').insert([qToSave]);
    if (error) {
      throw formatSupabaseWriteError('submit vision questionnaire', error);
    }
    notifyCmsUpdate('questionnaires');
    return true;
  }

  const current = getLocalData<VisionQuestionnaire[]>(ODA_QUESTIONNAIRES_KEY, []);
  setLocalData(ODA_QUESTIONNAIRES_KEY, [qToSave, ...current]);
  notifyCmsUpdate('questionnaires');
  return true;
}

export async function deleteQuestionnaireFromDatabase(id: string): Promise<boolean> {
  const supabase = createClient();
  if (supabase) {
    const { data: deletedRows, error } = await supabase
      .from('vision_questionnaires')
      .delete()
      .eq('id', id)
      .select('id');

    if (error) {
      throw formatSupabaseWriteError('delete vision brief', error);
    }

    if (!deletedRows || deletedRows.length === 0) {
      throw new Error(
        'Vision brief could not be deleted from the database (not found or permission denied).'
      );
    }

    notifyCmsUpdate('questionnaires');
    return true;
  }

  const current = getLocalData<VisionQuestionnaire[]>(ODA_QUESTIONNAIRES_KEY, []);
  const filtered = current.filter((item) => item.id !== id);
  setLocalData(ODA_QUESTIONNAIRES_KEY, filtered);
  notifyCmsUpdate('questionnaires');
  return true;
}

// ----------------------------------------------------
// HARDENED MEDIA UPLOAD (MIME + EXTENSION + MAGIC BYTES)
// ----------------------------------------------------
export async function uploadMediaFile(file: File): Promise<string> {
  const validation = validateMediaFile(file);
  if (!validation.valid || !validation.extension) {
    throw new Error(validation.error || 'Invalid media file.');
  }

  const magicValid = await validateFileMagicBytes(file);
  if (!magicValid) {
    throw new Error(
      'File content does not match its declared image or video format. Upload rejected for security.'
    );
  }

  const supabase = createClient();
  if (supabase) {
    const fileName = `${generateUUID()}.${validation.extension}`;
    const filePath = `uploads/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('oda-assets')
      .upload(filePath, file, {
        contentType: file.type,
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadError) {
      throw formatSupabaseWriteError('upload media file', uploadError);
    }

    const { data } = supabase.storage.from('oda-assets').getPublicUrl(filePath);
    if (!data?.publicUrl) {
      throw new Error('Failed to obtain public URL for uploaded media.');
    }

    return data.publicUrl;
  }

  // Offline local-only fallback (strictly small images only)
  if (!file.type.startsWith('image/') || file.size > 2 * 1024 * 1024) {
    throw new Error('Storage backend is not configured for large media or video uploads.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}
