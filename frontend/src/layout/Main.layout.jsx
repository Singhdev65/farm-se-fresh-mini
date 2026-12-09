import Header from "../components/header";
import Footer from "../components/footer";
import { useLocation } from "react-router-dom";

const MainLayout = ({ children }) => {
  const isAdmin = useLocation().pathname.startsWith("/admin");
  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main className="flex-1 pt-16">
        {children}
      </main>
      {!isAdmin && <Footer />}
    </div>
  );
};

export default MainLayout;
