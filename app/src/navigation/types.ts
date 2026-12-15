// Route param lists for each navigator
export type AuthStackParamList = {
  SignIn: undefined;
  // phone is only passed to verifyOtp; the screen shows masked
  VerifyPhone: { phone: string; masked: string };
};
