import { useState } from "react";
import Navbar from "./Navbar";
import Hero from "./Hero";
import Features from "./Features";
import Pricing from "./Pricing";
import Contact from "./Contact";
import Footer from "./Footer";
import LoginModal from "./LoginModal";

export default function Home() {
  const [loginOpen, setLoginOpen] = useState(false);

  const openLogin = () => setLoginOpen(true);
  const closeLogin = () => setLoginOpen(false);

  return (
    <div className="min-h-screen scroll-smooth bg-white font-sans text-slate-900">
      <Navbar onLoginClick={openLogin} />

      <main>
        <section id="home">
          <Hero onLoginClick={openLogin} onGetStarted={openLogin} />
        </section>

        <section id="features" className="scroll-mt-20">
          <Features />
        </section>

        <section id="pricing" className="scroll-mt-20">
          <Pricing onLoginClick={openLogin} onGetStarted={openLogin} />
        </section>

        <section id="contact" className="scroll-mt-20">
          <Contact />
        </section>
      </main>

      <Footer />

      {loginOpen && (
        <LoginModal
          isOpen={loginOpen}
          open={loginOpen}
          onClose={closeLogin}
        />
      )}
    </div>
  );
}