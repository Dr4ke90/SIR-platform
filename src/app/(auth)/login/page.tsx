import Box from "@mui/material/Box";

import LoginForm from "@/features/auth/client/components/auth/LoginForm";
import GuestOnly from "@/features/auth/client/components/auth/GuestOnly";

const Login = async ({ searchParams }: { searchParams: Promise<{ expired?: string }> }) => {
  const { expired } = await searchParams;
  return (
    <GuestOnly>
      <Box sx={{ position: "absolute", top: "200px", left: "35%" }}>
        {expired === "1" && <p role="status">Sesiunea a expirat sau a fost închisă. Autentifică-te din nou.</p>}
        <LoginForm />
      </Box>
    </GuestOnly>
  );
};

export default Login;
