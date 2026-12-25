import type { CanopLocale, CanopMessages } from "@canop/ui";

export const emailVerificationMessages: Record<CanopLocale, CanopMessages> = {
  fr: {
    "auth.register.verifyEmail.title": "Vérifiez vos emails",
    "auth.register.verifyEmail.message":
      "Votre compte est créé. Pour l'activer, ouvrez le lien envoyé à cette adresse :",
    "auth.login.emailNotVerified.title": "Compte à activer",
    "auth.login.emailNotVerified.message":
      "Votre compte n'est pas encore activé. Ouvrez le lien d'activation reçu par email, puis reconnectez-vous.",
    "auth.verify.title": "Activer votre compte",
    "auth.verify.message": "Appuyez sur le bouton pour confirmer votre email et activer le compte.",
    "auth.verify.notYourAccount":
      "Vous n'avez pas créé ce compte ? N'appuyez pas sur le bouton et ignorez l'email.",
    "auth.verify.submit": "Activer mon compte",
    "auth.verify.error":
      "L'activation n'a pas pu être confirmée. Vérifiez votre connexion internet, puis réessayez.",
    "auth.verify.linkRejected":
      "Ce lien est invalide, expiré ou déjà utilisé. Si vous avez déjà activé votre compte, connectez-vous.",
    "auth.verify.success.title": "Compte activé",
    "auth.verify.success.message":
      "Votre compte est activé. Vous pouvez vous connecter ici ou dans l'application.",
    "auth.verify.request.title": "Nouveau lien d'activation",
    "auth.verify.request.message":
      "Saisissez l'email de votre compte pour recevoir un nouveau lien d'activation.",
    "auth.verify.request.submit": "Envoyer un nouveau lien",
    "auth.verify.spamHint": "Vous ne trouvez pas l'email ? Regardez dans vos indésirables.",
    "auth.verify.resend.submit": "Renvoyer le lien",
    "auth.verify.resend.sent":
      "Si un compte est à activer avec cet email, un nouveau lien vient d'être envoyé.",
    "auth.verify.resend.error":
      "La demande n'a pas abouti. Vérifiez votre connexion internet, puis réessayez.",
    "auth.verify.tooManyRequests":
      "Trop de demandes. Patientez quelques minutes avant de réessayer.",
    "auth.verify.tooManyRequestsFor": "Trop de demandes. Réessayez dans {minutes} min.",
  },
  en: {
    "auth.register.verifyEmail.title": "Check your email",
    "auth.register.verifyEmail.message":
      "Your account has been created. To activate it, open the link sent to this address:",
    "auth.login.emailNotVerified.title": "Account not activated",
    "auth.login.emailNotVerified.message":
      "Your account is not activated yet. Open the activation link you received by email, then sign in again.",
    "auth.verify.title": "Activate your account",
    "auth.verify.message": "Press the button to confirm your email and activate the account.",
    "auth.verify.notYourAccount":
      "Didn't create this account? Do not press the button and ignore the email.",
    "auth.verify.submit": "Activate my account",
    "auth.verify.error":
      "The activation could not be confirmed. Check your internet connection, then try again.",
    "auth.verify.linkRejected":
      "This link is invalid, expired or already used. If you have already activated your account, sign in.",
    "auth.verify.success.title": "Account activated",
    "auth.verify.success.message":
      "Your account is activated. You can sign in here or in the application.",
    "auth.verify.request.title": "New activation link",
    "auth.verify.request.message":
      "Enter the email of your account to receive a new activation link.",
    "auth.verify.request.submit": "Send a new link",
    "auth.verify.spamHint": "Can't find the email? Check your spam folder.",
    "auth.verify.resend.submit": "Resend the link",
    "auth.verify.resend.sent":
      "If an account is awaiting activation with this email, a new link has just been sent.",
    "auth.verify.resend.error":
      "The request did not go through. Check your internet connection, then try again.",
    "auth.verify.tooManyRequests":
      "Too many requests. Please wait a few minutes before trying again.",
    "auth.verify.tooManyRequestsFor": "Too many requests. Try again in {minutes} min.",
  },
};
