import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FAQ from "@/components/FAQ";
import AppScreenshotGenerator from "@/components/Generator";

export default function Home() {
  return (
    <div className="min-h-screen font-primary bg-gray-50">
      <Navbar />

      <div className="w-full py-8">
        <div className="text-center mb-12 px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-display font-bold tracking-tight text-gray-900 sm:text-4xl">
            Design App Store Screenshots in Minutes
          </h1>
          <p className="mt-4 max-w-2xl mx-auto text-xl text-gray-500 font-secondary">
            Create striking promotional visuals for the App Store and Google Play.
          </p>
          <p className="max-w-2xl mx-auto font-bold text-lg text-gray-600 font-secondary">
            No sign-up needed. Fast and free.
          </p>
        </div>

        <AppScreenshotGenerator />
      </div>

      <FAQ />
      <Footer />
    </div>
  );
}
