"use client";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import Image from "next/image";
import StudentWelcomeTour from "@/Components/StudentWelcomeTour";

export default function Navbar() {
  const pathname = usePathname();
  const [user, setUser] = useState(null);
    const [mentorPhoto, setMentorPhoto] = useState(null);
  const [userLoaded, setUserLoaded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
    const [showStudentTour, setShowStudentTour] = useState(false);
    const [tourMinor, setTourMinor] = useState(false);
  const [tourStart, setTourStart] = useState(0);
  const tourHandled = useRef(false);
  const [pages, setPages] = useState([]);

  useEffect(() => {
    supabase.from("site_pages").select("slug, title").eq("published", true).order("created_at")
      .then(({ data }) => setPages(data || []));
  }, []);

  function getInitials(user) {
    const name = user?.user_metadata?.name;
    if (name) {
      return name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
    }
    return user?.email?.[0]?.toUpperCase() || "?";
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data?.session?.user || null);
      setUserLoaded(true);

      supabase.auth.getUser().then(({ data: freshData }) => {
        if (freshData?.user) {
          setUser(freshData.user);
                    supabase
            .from("student_profiles")
                        .select("date_of_birth, consent_status")
            .eq("user_id", freshData.user.id)
            .maybeSingle()
            .then(async ({ data: sp }) => {
                            let age = 99;
              if (sp) {
                const [y, mo, d] = sp.date_of_birth.split("-").map(Number);
                const now = new Date();
                age = now.getFullYear() - y;
                if (now.getMonth() + 1 < mo || (now.getMonth() + 1 === mo && now.getDate() < d)) age--;
              }
              if (sp && age < 18 && sp.consent_status !== "approved") {
                await supabase.auth.signOut();
                window.location.href = "/login?reason=parent";
              }
            });
          if (freshData.user.user_metadata?.role === "mentor") {
            supabase
              .from("mentorss")
              .select("photo_url")
              .eq("user_id", freshData.user.id)
              .single()
              .then(({ data: mentorRow }) => {
                if (mentorRow?.photo_url) setMentorPhoto(mentorRow.photo_url);
              });
          }
        }
      });
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
      setUserLoaded(true);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Works out whether the student is under 18, then opens the tour at a given step
  async function openStudentTour(startAt = 0) {
    if (!user) return;
    const { data: sp } = await supabase
      .from("student_profiles")
      .select("date_of_birth, consent_status")
      .eq("user_id", user.id)
      .maybeSingle();

    let minor = false;
    if (sp) {
      const [y, mo, d] = sp.date_of_birth.split("-").map(Number);
      const now = new Date();
      let age = now.getFullYear() - y;
      if (now.getMonth() + 1 < mo || (now.getMonth() + 1 === mo && now.getDate() < d)) age--;
      minor = age < 18;
      if (minor && sp.consent_status !== "approved") return; // account not approved yet
    }
    setTourMinor(minor);
    setTourStart(startAt);
    setShowStudentTour(true);
  }

  // Show the tour once for students, carry on after a page change, and reopen it from Settings
  useEffect(() => {
    if (!user) return;
    const meta = user.user_metadata || {};
    if (meta.role === "mentor") return; // mentors have their own tour

    const replay = () => openStudentTour(0);
    window.addEventListener("peervia:open-tour", replay);

    if (!tourHandled.current) {
      tourHandled.current = true;
      let saved = null;
      try {
        saved = sessionStorage.getItem("peervia_tour_step");
      } catch (e) {}

      if (saved !== null) {
        openStudentTour(Number(saved) || 0);
      } else {
        const quietPage = ["/login", "/signup", "/apply", "/verify-age", "/forgot-password", "/reset-password"];
        if (!meta.student_tour_seen && !quietPage.includes(pathname) && !pathname.startsWith("/parent")) {
          openStudentTour(0);
        }
      }
    }

    return () => window.removeEventListener("peervia:open-tour", replay);
  }, [user, pathname]);

  async function closeStudentTour() {
    try {
      sessionStorage.removeItem("peervia_tour_step");
    } catch (e) {}
    setShowStudentTour(false);
    if (!user?.user_metadata?.student_tour_seen) {
      const { data } = await supabase.auth.updateUser({ data: { student_tour_seen: true } });
      if (data?.user) setUser(data.user);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    window.location.href = "/";
  }

  const linkClass = (href) => {
    const isActive = pathname === href;
    return `font-label text-[11px] tracking-[0.08em] uppercase px-4 py-2 rounded-full transition whitespace-nowrap ${
      isActive
        ? "bg-primary text-white font-semibold"
        : "text-muted font-medium hover:bg-primary hover:text-white"
    }`;
  };

  const mobileLinkClass = (href) => {
    const isActive = pathname === href;
    return `font-label text-xs tracking-[0.05em] uppercase block w-full text-left px-4 py-3 rounded-lg transition ${
      isActive
        ? "bg-primary text-white font-semibold"
        : "text-ink font-medium hover:bg-surface"
    }`;
  };

  return (
    <header className="border-b border-border bg-background sticky top-0 z-20">
            <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-y-3">
        <a href="/about" className="flex items-center gap-2 shrink-0">
          <Image src="/logo.png" alt="PeerVia logo" width={36} height={36} priority />
          <span className="font-display text-xl text-ink">PeerVia</span>
        </a>

        <nav className="order-last w-full flex flex-wrap justify-center gap-1 md:order-none md:w-auto">
          <a href="/" className={linkClass("/")}>Home</a>
          <a href="/mentors" className={linkClass("/mentors")}>Mentors</a>
          <a href="/course-guides" className={linkClass("/course-guides")}>Course Guides</a>
          <a href="/community" className={linkClass("/community")}>Community</a>
        </nav>

        <div className="flex items-center gap-3">
          {user && (
            <a href="/settings" className="w-9 h-9 rounded-full overflow-hidden shrink-0">
              {mentorPhoto || user.user_metadata?.avatar_url ? (
                <img src={mentorPhoto || user.user_metadata.avatar_url} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-primary text-white flex items-center justify-center font-bold text-sm">{getInitials(user)}</div>
              )}
            </a>
          )}
          <button onClick={() => setMenuOpen(!menuOpen)} className="w-9 h-9 text-2xl text-ink" aria-label="Toggle menu">
            {menuOpen ? "✕" : "☰"}
          </button>
        </div>

        {menuOpen && (
          <div className="absolute top-full right-0 w-full sm:w-72 max-h-[70vh] overflow-y-auto border border-border rounded-b-lg bg-background shadow-md px-4 py-3 space-y-1">
            {pages.map((p) => (
              <a key={p.slug} href={`/p/${p.slug}`} className={mobileLinkClass(`/p/${p.slug}`)}>{p.title}</a>
            ))}

            <a href="/about" className={mobileLinkClass("/about")}>About Us</a>
            <a href="/volunteer" className={mobileLinkClass("/volunteer")}>Volunteer</a>
            {userLoaded && (user?.user_metadata?.role === "mentor" ? (
              <a href="/mentor-account/dashboard" className={mobileLinkClass("/mentor-account/dashboard")}>Mentor Dashboard</a>
            ) : (
              <a href="/apply" className={mobileLinkClass("/apply")}>Become a Mentor</a>
            ))}
            <div className="border-t border-border my-2"></div>
            {user ? (
              <>
                {["leotweeling@gmail.com", "info.peervia@gmail.com"].includes(user.email) && (
                  <a href="/admin" className={mobileLinkClass("/admin")}>Admin</a>
                )}
                <a href="/settings" className={mobileLinkClass("/settings")}>Settings</a>
                <button onClick={handleLogout} className="font-label text-xs uppercase block w-full text-left px-4 py-3 text-red-600">Log out</button>
              </>
            ) : (
              <>
                <a href="/login" className={mobileLinkClass("/login")}>Login</a>
                <a href="/signup" className={mobileLinkClass("/signup")}>Sign up</a>
              </>
            )}
          </div>
        )}
      </div>
            <StudentWelcomeTour
        open={showStudentTour}
        onClose={closeStudentTour}
                firstName={user?.user_metadata?.firstName || (user?.user_metadata?.name || "").split(" ")[0]}
        isMinor={tourMinor}
                startStep={tourStart}
      />
    </header>
  );
}