import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import playtimeLogo from "@/assets/playtime-logo.png";

const navLinks = [
  { name: "HOME", path: "/" },
  { name: "SERIES", path: "/category/series" },
  { name: "MOVIES", path: "/category/movies" },
  { name: "DOCUMENTARIES", path: "/category/documentaries" },
  { name: "LIVE", path: "/category/live" }
];

const TopNav = () => {
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Determine active item based on current route
  const getActiveTab = () => {
    const path = location.pathname;
    if (path === "/") return "HOME";
    if (path.includes("/category/series")) return "SERIES";
    if (path.includes("/category/movies")) return "MOVIES";
    if (path.includes("/category/documentaries")) return "DOCUMENTARIES";
    if (path.includes("/category/live")) return "LIVE";
  
    return "";
  };

  const active = getActiveTab();

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-300 ${
        scrolled || location.pathname !== "/"
          ? "bg-background/95 backdrop-blur-sm border-b border-border/20"
          : "bg-transparent"
      }`}
    >
      <div className="flex items-center justify-between px-6 lg:px-10 h-16">
        {/* Left: Logo */}
        <div className="flex items-center gap-8">
          <Link to="/" className="flex items-center gap-2 hover:opacity-90 transition-opacity">
            <img src={playtimeLogo} alt="Playtime+" className="h-8 w-auto" />
            <span className="font-display text-foreground font-extrabold text-xl tracking-tight">
              PLAYTIME<span className="text-primary">+</span>
            </span>
          </Link>

          {/* Nav links */}
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.name}
                to={link.path}
                className={`px-3 py-1.5 text-xs font-body font-bold tracking-wider transition-colors ${
                  active === link.name
                    ? "text-primary"
                    : "text-foreground/80 hover:text-foreground"
                }`}
              >
                {link.name}
              </Link>
            ))}
          </nav>
        </div>

        {/* Right */}
        <div className="flex items-center gap-4">
          {/* <Link
            to="/admin"
            className={`text-xs font-body font-bold tracking-wider transition-colors px-3 py-1.5 rounded border border-border/60 hover:bg-secondary/40 ${
              active === "ADMIN" ? "text-primary border-primary/40" : "text-foreground/80 hover:text-foreground"
            }`}
          >
            ADMIN
          </Link>
          <button className="hidden sm:block text-xs font-body font-bold tracking-wider text-foreground/70 hover:text-foreground transition-colors">
            SIGN IN
          </button>
          <button className="bg-primary hover:bg-accent text-primary-foreground px-5 py-2.5 text-xs font-body font-bold tracking-wider transition-colors border border-primary">
            GET PLAYTIME+
          </button> */}
        </div>
      </div>
    </header>
  );
};

export default TopNav;
