'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Send,
  Mail,
  Plus,
  Bell,
  Search,
  LayoutGrid,
  Briefcase,
  FileText,
  Tag,
  UserPlus,
  MoreHorizontal,
  Eye,
  Crown,
  Check,
  Monitor,
  Tablet,
  Smartphone,
  Sparkles,
  Zap,
  Shield,
  BarChart3,
  X,
  Loader2,
  Lock,
  Gift,
  Laptop,
  Users,
  Building,
} from 'lucide-react';

interface TemplateItem {
  id: string;
  name: string;
  description: string;
  category: 'Business' | 'Newsletter' | 'Promotional' | 'Welcome' | 'Others';
  isPremium?: boolean;
  subject: string;
  body: string;
  heroHeadline: string;
  heroSubtitle: string;
  heroCta: string;
  thumbnailType: 'laptop' | 'welcome' | 'gift' | 'newsletter' | 'password' | 'community' | 'custom';
  isCustom?: boolean;
}

interface TemplatesClientViewProps {
  userEmail: string;
  dbTemplates?: Array<{
    id: string;
    name: string;
    subject: string;
    body: string;
    category: string;
    isCustom?: boolean;
  }>;
}

export default function TemplatesClientView({
  userEmail,
  dbTemplates = [],
}: TemplatesClientViewProps) {
  const router = useRouter();

  // Selected category filter
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('thank-you');
  const [deviceMode, setDeviceMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showNotificationPopup, setShowNotificationPopup] = useState(false);

  // Form states for creating a new template
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<TemplateItem['category']>('Business');
  const [newSubject, setNewSubject] = useState('');
  const [newBody, setNewBody] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Built-in high fidelity templates matching reference image
  const defaultTemplates: TemplateItem[] = [
    {
      id: 'thank-you',
      name: 'Thank You Email',
      description: 'A heartfelt thank you email template.',
      category: 'Business',
      subject: 'Thank You for being a part of our journey, {{name}}!',
      body: `Dear {{name}},\n\nThank you for choosing Solvrex! We are thrilled to have you with us. Together, let's achieve more and grow further.\n\nPlease find your personal verification statement ({{document}}) attached.\n\nWarm regards,\n{{sender}}`,
      heroHeadline: 'Thank You!',
      heroSubtitle: 'For being a part of our journey',
      heroCta: 'Stay Connected →',
      thumbnailType: 'laptop',
    },
    {
      id: 'welcome-email',
      name: 'Welcome Email',
      description: 'A perfect welcome template.',
      category: 'Welcome',
      isPremium: true,
      subject: 'Welcome to Solvrex, {{name}}! Let’s get started',
      body: `Hello {{name}},\n\nWelcome to Solvrex! Let's get started together and scale your email outreach.\n\nYour onboarding guide ({{document}}) is attached for your quick reference.\n\nBest regards,\n{{sender}}`,
      heroHeadline: 'Welcome to Solvrex',
      heroSubtitle: "Let's get started together",
      heroCta: 'Get Started →',
      thumbnailType: 'welcome',
    },
    {
      id: 'promotional-email',
      name: 'Promotional Email',
      description: 'Boost your sales with this template.',
      category: 'Promotional',
      subject: 'Special Offer: Exclusive discount inside for {{name}}!',
      body: `Hi {{name}},\n\nDon't miss out on our exclusive special offer crafted just for you!\n\nReview your personal coupon details and pricing tier in the attached document ({{document}}).\n\nCheers,\n{{sender}}`,
      heroHeadline: 'Special Offer',
      heroSubtitle: "Don't miss out on our exclusive offer!",
      heroCta: 'Shop Now →',
      thumbnailType: 'gift',
    },
    {
      id: 'monthly-newsletter',
      name: 'Newsletter Template',
      description: 'Share news and updates.',
      category: 'Newsletter',
      isPremium: true,
      subject: 'Solvrex Monthly Digest — Updates for {{name}}',
      body: `Dear {{name}},\n\nStay updated with our latest news, features, and community announcements.\n\nRead your full monthly intelligence report ({{document}}) attached.\n\nWarm wishes,\n{{sender}}`,
      heroHeadline: 'Monthly Newsletter',
      heroSubtitle: 'Stay updated with our latest news.',
      heroCta: 'Read More →',
      thumbnailType: 'newsletter',
    },
    {
      id: 'password-reset',
      name: 'Password Reset',
      description: 'Help users regain access.',
      category: 'Others',
      subject: 'Reset your Solvrex security credentials',
      body: `Hi {{name}},\n\nClick below to reset your password. Your identity token and instructions ({{document}}) have been generated.\n\nIf you did not make this request, please contact support immediately.\n\nSecurity Team,\n{{sender}}`,
      heroHeadline: 'Reset Your Password',
      heroSubtitle: 'Click below to reset your password.',
      heroCta: 'Reset Password →',
      thumbnailType: 'password',
    },
    {
      id: 'community-invite',
      name: 'Community Invite',
      description: 'Grow your community.',
      category: 'Welcome',
      subject: 'You are invited to join our community, {{name}}!',
      body: `Hello {{name}},\n\nBe a part of something bigger! Join our global network of developers, creators and automation architects.\n\nReview your invitation pass ({{document}}) attached.\n\nSee you inside,\n{{sender}}`,
      heroHeadline: 'Join Our Community',
      heroSubtitle: 'Be a part of something bigger!',
      heroCta: 'Join Now →',
      thumbnailType: 'community',
    },
  ];

  // Map database templates
  const userMappedTemplates: TemplateItem[] = dbTemplates.map((t) => ({
    id: t.id,
    name: t.name,
    description: 'Custom user-created template.',
    category: 'Others',
    subject: t.subject,
    body: t.body,
    heroHeadline: t.name,
    heroSubtitle: t.subject,
    heroCta: 'View Details →',
    thumbnailType: 'custom',
    isCustom: true,
  }));

  const allTemplates = [...defaultTemplates, ...userMappedTemplates];

  // Filter templates by category and search
  const filteredTemplates = useMemo(() => {
    return allTemplates.filter((tpl) => {
      const matchesCategory =
        activeCategory === 'All' || tpl.category === activeCategory;
      const matchesSearch =
        tpl.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tpl.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tpl.subject.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [allTemplates, activeCategory, searchQuery]);

  // Selected template for live preview
  const selectedTemplate = useMemo(() => {
    return (
      allTemplates.find((t) => t.id === selectedTemplateId) ||
      allTemplates[0]
    );
  }, [allTemplates, selectedTemplateId]);

  // Handle "Use Template" -> navigates to campaign creation with prefilled params
  const handleUseTemplate = (tpl: TemplateItem) => {
    const params = new URLSearchParams();
    params.set('name', tpl.name);
    params.set('subject', tpl.subject);
    params.set('body', tpl.body);
    router.push(`/campaigns/new?${params.toString()}`);
  };

  // Handle create template submit
  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newSubject.trim() || !newBody.trim()) {
      setFormError('Please fill in all fields');
      return;
    }
    setIsSubmitting(true);
    setFormError('');
    try {
      const res = await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName,
          category: newCategory,
          subject: newSubject,
          body: newBody,
        }),
      });
      if (!res.ok) {
        const j = await res.json();
        throw new Error(j.error || 'Failed to save template');
      }
      setShowCreateModal(false);
      setNewName('');
      setNewSubject('');
      setNewBody('');
      router.refresh();
    } catch (err: any) {
      setFormError(err.message || 'Error creating template');
    } finally {
      setIsSubmitting(false);
    }
  };

  const categories = [
    { label: 'All Templates', value: 'All', icon: LayoutGrid },
    { label: 'Business', value: 'Business', icon: Briefcase },
    { label: 'Newsletter', value: 'Newsletter', icon: FileText },
    { label: 'Promotional', value: 'Promotional', icon: Tag },
    { label: 'Welcome', value: 'Welcome', icon: UserPlus },
    { label: 'Others', value: 'Others', icon: MoreHorizontal },
  ];

  return (
    <div className="space-y-6 pb-16 animate-fade-in relative max-w-[1500px] mx-auto">
      {/* 1. Hero Section with soft lavender gradient & flying airplane */}
      <div className="relative rounded-3xl bg-gradient-to-r from-[#f5f3ff] via-[#ede9fe]/70 to-[#fdf2f8]/50 border border-indigo-100/90 p-6 sm:p-8 overflow-hidden shadow-xs">
        {/* Floating 3D envelope illustration with hearts & paper airplane path */}
        <div className="absolute right-12 top-4 pointer-events-none hidden md:block">
          <svg width="240" height="100" viewBox="0 0 240 100" fill="none">
            <path
              d="M 10 80 C 70 85, 110 30, 180 35"
              stroke="#a5b4fc"
              strokeWidth="2"
              strokeDasharray="4 4"
              fill="none"
            />
          </svg>
          <div className="absolute right-8 top-1 animate-float">
            <div className="relative">
              {/* 3D Purple Envelope */}
              <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-[#6366f1] via-[#8b5cf6] to-[#a855f7] flex items-center justify-center text-white shadow-2xl shadow-indigo-500/40 rotate-6">
                <Send className="w-8 h-8 fill-white/20 stroke-[2.2]" />
              </div>
              <span className="absolute -top-1 -right-1 text-sm">✨</span>
              <span className="absolute -bottom-1 -left-1 text-xs">💜</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2">
            {/* Top pill badge */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/85 border border-indigo-200/80 text-indigo-800 shadow-2xs backdrop-blur-sm">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              <span>Create stunning emails with ease ✨</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Email Templates
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 font-medium">
              Choose from beautiful templates or create your own.
            </p>
          </div>

          {/* Top-Right Controls */}
          <div className="flex items-center gap-3">
            {/* Notification Bell with Red Badge */}
            <div className="relative">
              <button
                onClick={() => setShowNotificationPopup(!showNotificationPopup)}
                className="relative w-10 h-10 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-md flex items-center justify-center text-slate-600 hover:text-slate-900 transition-all"
                aria-label="View notifications"
              >
                <Bell className="w-4.5 h-4.5" />
                <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-white">
                  2
                </span>
              </button>

              {showNotificationPopup && (
                <div className="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 z-30 animate-fade-in text-xs space-y-2">
                  <div className="font-bold text-slate-900 border-b border-slate-100 pb-2">
                    Template Updates
                  </div>
                  <p className="text-slate-600">
                    2 new templates were added: <b>Newsletter Template</b> and <b>Welcome Email</b>.
                  </p>
                </div>
              )}
            </div>

            {/* + Create Template Button */}
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] hover:from-[#4338ca] hover:to-[#6d28d9] shadow-md shadow-indigo-600/25 hover:shadow-xl hover:shadow-indigo-600/35 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Create Template</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Category Filter Pills & Search Bar Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs p-3 sm:p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {categories.map((cat) => {
            const Icon = cat.icon;
            const isActive = activeCategory === cat.value;
            return (
              <button
                key={cat.value}
                onClick={() => setActiveCategory(cat.value)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-200 ${
                  isActive
                    ? 'bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] text-white shadow-md shadow-indigo-600/20 scale-102'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search Bar */}
        <div className="relative min-w-[240px] sm:min-w-[280px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5 pointer-events-none" />
          <input
            type="text"
            placeholder="Search templates..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-1.5 text-xs sm:text-sm bg-[#f8fafc] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium text-slate-800 placeholder-slate-400"
          />
        </div>
      </div>

      {/* 3. Main Split View: Gallery Grid (Left) & Live Preview (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Side: Template Gallery (7 cols on desktop) */}
        <div className="lg:col-span-7 space-y-4">
          {filteredTemplates.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                <FileText className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm">No templates found</h3>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                Try searching for something else or create a custom template.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredTemplates.map((tpl) => {
                const isSelected = selectedTemplateId === tpl.id;
                return (
                  <div
                    key={tpl.id}
                    onClick={() => setSelectedTemplateId(tpl.id)}
                    className={`bg-white rounded-3xl border transition-all duration-200 p-4 flex flex-col justify-between cursor-pointer group relative overflow-hidden ${
                      isSelected
                        ? 'border-indigo-600 ring-2 ring-indigo-600/20 shadow-md shadow-indigo-600/10'
                        : 'border-slate-200/80 hover:border-slate-300 hover:shadow-md'
                    }`}
                  >
                    {/* Visual Card Thumbnail Preview */}
                    <div className="relative rounded-2xl bg-gradient-to-br from-[#f8fafc] to-[#ede9fe]/40 border border-slate-100 p-4 h-44 flex flex-col justify-between overflow-hidden">
                      {/* Top Row: Solvrex logo & Badge */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <div className="w-5 h-5 rounded-md bg-[#4f46e5] text-white flex items-center justify-center text-[10px] font-bold">
                            <Send className="w-2.5 h-2.5" />
                          </div>
                          <span className="font-bold text-xs text-slate-900">Solvrex</span>
                        </div>

                        {/* Top Right Badges */}
                        <div className="flex items-center gap-1.5">
                          {tpl.isPremium && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fef3c7] text-[#b45309] border border-[#fde68a]">
                              <Crown className="w-2.5 h-2.5 fill-[#b45309]" />
                              <span>Premium</span>
                            </span>
                          )}
                          {isSelected && (
                            <div className="w-5 h-5 rounded-full bg-[#4f46e5] text-white flex items-center justify-center shadow-sm">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Middle: Sample Email Typography & 3D Illustration */}
                      <div className="flex items-end justify-between gap-2 mt-auto">
                        <div className="space-y-1 max-w-[140px]">
                          <div className="font-extrabold text-sm text-slate-900 leading-tight">
                            {tpl.heroHeadline}
                          </div>
                          <div className="text-[10px] text-slate-500 line-clamp-2">
                            {tpl.heroSubtitle}
                          </div>
                          <div className="pt-1">
                            <span className="inline-block px-2 py-0.5 rounded-md bg-[#4f46e5] text-white text-[9px] font-bold">
                              {tpl.heroCta}
                            </span>
                          </div>
                        </div>

                        {/* 3D Illustration Graphics */}
                        <div className="shrink-0 mb-1">
                          {tpl.thumbnailType === 'laptop' && (
                            <div className="w-16 h-14 rounded-xl bg-gradient-to-tr from-slate-800 to-indigo-900 text-white flex items-center justify-center shadow-md rotate-[-8deg] group-hover:rotate-0 transition-transform">
                              <Laptop className="w-8 h-8 text-indigo-200" />
                            </div>
                          )}
                          {tpl.thumbnailType === 'welcome' && (
                            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-500 to-purple-500 text-white flex items-center justify-center shadow-md rotate-6 group-hover:rotate-0 transition-transform">
                              <Mail className="w-7 h-7 fill-white/20" />
                            </div>
                          )}
                          {tpl.thumbnailType === 'gift' && (
                            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-rose-500 to-orange-400 text-white flex items-center justify-center shadow-md rotate-[-6deg] group-hover:rotate-0 transition-transform">
                              <Gift className="w-7 h-7" />
                            </div>
                          )}
                          {tpl.thumbnailType === 'newsletter' && (
                            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-cyan-500 text-white flex items-center justify-center shadow-md rotate-3 group-hover:rotate-0 transition-transform">
                              <Building className="w-7 h-7" />
                            </div>
                          )}
                          {tpl.thumbnailType === 'password' && (
                            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-700 to-violet-800 text-white flex items-center justify-center shadow-md rotate-[-4deg] group-hover:rotate-0 transition-transform">
                              <Lock className="w-7 h-7" />
                            </div>
                          )}
                          {tpl.thumbnailType === 'community' && (
                            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-purple-600 to-pink-500 text-white flex items-center justify-center shadow-md rotate-4 group-hover:rotate-0 transition-transform">
                              <Users className="w-7 h-7" />
                            </div>
                          )}
                          {tpl.thumbnailType === 'custom' && (
                            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-slate-700 to-slate-900 text-white flex items-center justify-center shadow-md">
                              <FileText className="w-7 h-7" />
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Card Information */}
                    <div className="pt-3 pb-2 space-y-0.5">
                      <h3 className="font-bold text-slate-900 text-sm">{tpl.name}</h3>
                      <p className="text-xs text-slate-400 line-clamp-1">{tpl.description}</p>
                    </div>

                    {/* Action Buttons: Preview & Use Template */}
                    <div className="pt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTemplateId(tpl.id);
                        }}
                        className="flex-1 py-1.5 px-3 rounded-xl border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-all flex items-center justify-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5 text-slate-500" />
                        <span>Preview</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleUseTemplate(tpl);
                        }}
                        className="flex-1 py-1.5 px-3 rounded-xl font-semibold text-xs text-white bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] hover:from-[#4338ca] hover:to-[#6d28d9] shadow-sm shadow-indigo-600/20 hover:shadow-md transition-all flex items-center justify-center gap-1.5"
                      >
                        <Send className="w-3 h-3 fill-white/20 stroke-[2.2]" />
                        <span>Use Template</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Side: Live Template Preview Panel (5 cols on desktop) */}
        <div className="lg:col-span-5 sticky top-6">
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-md p-5 sm:p-6 space-y-4">
            {/* Header with Title & Device Toggles */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-indigo-600" />
                <h2 className="font-bold text-slate-900 text-sm tracking-tight">
                  Template Preview
                </h2>
              </div>

              {/* Desktop / Tablet / Mobile device mode toggle pills */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/60">
                <button
                  onClick={() => setDeviceMode('desktop')}
                  className={`p-1.5 rounded-lg transition-all ${
                    deviceMode === 'desktop'
                      ? 'bg-[#4f46e5] text-white shadow-xs'
                      : 'text-slate-400 hover:text-slate-700'
                  }`}
                  title="Desktop Preview"
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setDeviceMode('tablet')}
                  className={`p-1.5 rounded-lg transition-all ${
                    deviceMode === 'tablet'
                      ? 'bg-[#4f46e5] text-white shadow-xs'
                      : 'text-slate-400 hover:text-slate-700'
                  }`}
                  title="Tablet Preview"
                >
                  <Tablet className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setDeviceMode('mobile')}
                  className={`p-1.5 rounded-lg transition-all ${
                    deviceMode === 'mobile'
                      ? 'bg-[#4f46e5] text-white shadow-xs'
                      : 'text-slate-400 hover:text-slate-700'
                  }`}
                  title="Mobile Preview"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Email Client Live Canvas */}
            <div
              className={`transition-all duration-300 rounded-2xl bg-[#fafafa] border border-slate-200 p-4 sm:p-5 text-slate-800 ${
                deviceMode === 'mobile'
                  ? 'max-w-[340px] mx-auto border-2 border-slate-300 shadow-xl'
                  : deviceMode === 'tablet'
                  ? 'max-w-[420px] mx-auto'
                  : 'w-full'
              }`}
            >
              {/* Email Navbar */}
              <div className="flex items-center justify-between pb-4 border-b border-slate-200/60 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-slate-900">
                  <div className="w-5 h-5 rounded-md bg-[#4f46e5] text-white flex items-center justify-center text-[10px]">
                    <Send className="w-2.5 h-2.5" />
                  </div>
                  <span>Solvrex</span>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-medium text-slate-500">
                  <span>Home</span>
                  <span>Features</span>
                  <span>Support</span>
                </div>
              </div>

              {/* Email Hero Section */}
              <div className="pt-6 pb-4 text-center space-y-3">
                <h3 className="text-2xl font-black text-slate-900 tracking-tight">
                  {selectedTemplate.heroHeadline}
                </h3>
                <p className="text-xs font-semibold text-slate-600">
                  {selectedTemplate.heroSubtitle}
                </p>
                <p className="text-[11px] text-slate-500 leading-relaxed max-w-xs mx-auto">
                  We&apos;re thrilled to have you with us. Together, let&apos;s achieve more and grow further.
                </p>

                {/* 3D Envelope Illustration in preview */}
                <div className="py-2 flex items-center justify-center">
                  <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-[#6366f1] to-[#a855f7] text-white flex items-center justify-center shadow-xl shadow-indigo-500/25 rotate-6">
                    <Send className="w-8 h-8 fill-white/20 stroke-[2.2]" />
                  </div>
                </div>

                <div>
                  <button className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#4f46e5] shadow-md shadow-indigo-600/25">
                    {selectedTemplate.heroCta}
                  </button>
                </div>
              </div>

              {/* 3-Column Features Section */}
              <div className="grid grid-cols-3 gap-2 py-4 border-y border-slate-200/60 text-center my-3">
                <div className="space-y-1">
                  <div className="w-7 h-7 mx-auto rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Zap className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-[10px] font-bold text-slate-800">Smart Automation</div>
                </div>
                <div className="space-y-1">
                  <div className="w-7 h-7 mx-auto rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Shield className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-[10px] font-bold text-slate-800">Reliable Delivery</div>
                </div>
                <div className="space-y-1">
                  <div className="w-7 h-7 mx-auto rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                    <BarChart3 className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-[10px] font-bold text-slate-800">Powerful Analytics</div>
                </div>
              </div>

              {/* Email Footer & Sign-off */}
              <div className="pt-2 text-center space-y-2 text-[11px] text-slate-400">
                <p className="text-slate-600 font-medium">With gratitude, The Solvrex Team ❤️</p>
                <div className="flex items-center justify-center gap-3 pt-1 text-slate-400">
                  <span className="hover:text-slate-700 cursor-pointer">in</span>
                  <span className="hover:text-slate-700 cursor-pointer">git</span>
                  <span className="hover:text-slate-700 cursor-pointer">x</span>
                  <span className="hover:text-slate-700 cursor-pointer">yt</span>
                </div>
              </div>
            </div>

            {/* Quick Action below preview */}
            <div className="pt-2">
              <button
                onClick={() => handleUseTemplate(selectedTemplate)}
                className="w-full py-2.5 px-4 rounded-xl font-bold text-xs text-white bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] hover:from-[#4338ca] hover:to-[#6d28d9] shadow-md shadow-indigo-600/25 transition-all flex items-center justify-center gap-2"
              >
                <Send className="w-3.5 h-3.5 fill-white/20 stroke-[2.2]" />
                <span>Use This Template in New Campaign</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Create Template Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-lg w-full shadow-2xl border border-slate-200 space-y-4 animate-fade-in text-slate-900">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                </div>
                <h3 className="text-base font-bold">Create Custom Template</h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateTemplate} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Template Name</label>
                <input
                  type="text"
                  placeholder="e.g. VIP Client Appreciation"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-medium text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as any)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="Business">Business</option>
                  <option value="Newsletter">Newsletter</option>
                  <option value="Promotional">Promotional</option>
                  <option value="Welcome">Welcome</option>
                  <option value="Others">Others</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Email Subject</label>
                <input
                  type="text"
                  placeholder="e.g. Special appreciation note for {{name}}"
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-medium text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700">Email Body Message</label>
                  <span className="text-[10px] text-slate-400">Placeholders supported</span>
                </div>
                <textarea
                  rows={6}
                  placeholder="Dear {{name}},\n\nWrite your template message here..."
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  required
                />
              </div>

              {/* Placeholder Pills */}
              <div className="flex items-center gap-1.5 pt-0.5">
                <span className="text-slate-400 text-[10px]">Insert tag:</span>
                {['name', 'document', 'sender'].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setNewBody(newBody + `{{${tag}}}`)}
                    className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-mono text-[10px] font-bold"
                  >
                    + {`{{${tag}}}`}
                  </button>
                ))}
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="py-2 px-4 rounded-xl border border-slate-200 font-semibold text-xs text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="py-2 px-5 rounded-xl font-bold text-xs text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 shadow-md shadow-indigo-600/25 disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isSubmitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>Save Template</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
