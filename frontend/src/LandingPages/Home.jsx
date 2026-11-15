import { useNavigate } from "react-router-dom";
import Navbar from "./Navbar";
import Hero from "./Hero";
import Features from "./Features";
import Pricing from "./Pricing";
import Contact from "./Contact";
import Footer from "./Footer";

export default function Home() {
  const navigate = useNavigate();
  const handleLogin = () => navigate("/login");

  return (
    <div className="min-h-screen scroll-smooth bg-white font-sans text-slate-900">
      <Navbar onLoginClick={handleLogin} />

      <main>
        <section id="home">
          <Hero onLoginClick={handleLogin} onGetStarted={handleLogin} />
        </section>

        <section id="features" className="scroll-mt-20">
          <Features />
        </section>

        <section id="pricing" className="scroll-mt-20">
          <Pricing onLoginClick={handleLogin} onGetStarted={handleLogin} />
        </section>

        <section id="contact" className="scroll-mt-20">
          <Contact />
        </section>
      </main>

      <Footer />
    </div>
  );
}