export type Lang = 'en' | 'es';

export interface Translations {
  // nav
  navAdmin: string;
  navLogout: string;
  // login
  loginTitle: string;
  loginSubtitle: string;
  loginPhone: string;
  loginPin: string;
  loginPinPlaceholder: string;
  loginSubmit: string;
  loginErrorRequired: string;
  loginErrorInvalid: string;
  loginGoogle: string;
  loginGoogleHint: string;
  loginAdminAccess: string;
  loginErrorGoogle: string;
  loginErrorUnverified: string;
  loginErrorGoogleDisabled: string;
  loginErrorAdminOnly: string;
  // dashboard
  dashTitle: string;
  dashNewTrip: string;
  dashExpenses: string;
  dashNoTrips: string;
  dashCreateFirst: string;
  // trip form
  tripFormTitle: string;
  tripFormBack: string;
  tripFormName: string;
  tripFormNamePlaceholder: string;
  tripFormMembers: string;
  tripFormMembersHint: string;
  tripFormCreate: string;
  tripFormErrorName: string;
  // trip detail
  tripBack: string;
  tripAddExpense: string;
  tripMembers: string;
  tripManageMembers: string;
  tripCurrentMembers: string;
  tripAddMembers: string;
  tripAddMembersSubmit: string;
  tripNoUsersToAdd: string;
  tripInviteLink: string;
  tripInviteHint: string;
  tripInviteCreate: string;
  tripInviteCopy: string;
  tripInviteCopied: string;
  tripInviteRevoke: string;
  tripInviteExpires: string;
  tripInviteNone: string;
  tripInviteUses: string;
  tripAdminBadge: string;
  tripMakeAdmin: string;
  tripRemoveAdmin: string;
  tripClosed: string;
  tripClose: string;
  tripReopen: string;
  tripCloseConfirm: string;
  tripClosedExpenseBlocked: string;
  tripCloseToSettle: string;
  tripSettlementPaid: string;
  tripSettlementReceived: string;
  tripSettlementDone: string;
  tripMarkPaid: string;
  tripMarkReceived: string;
  tripAdminConfirm: string;
  tripAdminConfirmPrompt: string;
  // invite landing
  inviteTitle: string;
  inviteSubtitle: string;
  inviteJoinHint: string;
  inviteSignIn: string;
  inviteInvalidTitle: string;
  inviteInvalidBody: string;
  tripSettlements: string;
  tripAllSettled: string;
  tripBalances: string;
  tripPaid: string;
  tripOwes: string;
  tripExpenses: string;
  tripPaidBy: string;
  tripSplit: string;
  tripDelete: string;
  tripNoExpenses: string;
  tripAddOne: string;
  // expense form
  expTitle: string;
  expEditTitle: string;
  expBack: string;
  expDescription: string;
  expDescPlaceholder: string;
  expAmount: string;
  expDate: string;
  expPaidBy: string;
  expSplitBetween: string;
  expSubmit: string;
  expUpdate: string;
  expError: string;
  expType: string;
  expTypeStandard: string;
  expTypeAccommodation: string;
  expFrom: string;
  expTo: string;
  expCheckoutHint: string;
  expWhoStays: string;
  expPickDatesFirst: string;
  expNights: string;
  expErrorDateRange: string;
  expErrorEmptyNight: string;
  tripEdit: string;
  // admin
  adminTitle: string;
  adminAddUser: string;
  adminPhone: string;
  adminEmail: string;
  adminName: string;
  adminPin: string;
  adminNewPin: string;
  adminAdd: string;
  adminUsers: string;
  adminTrips: string;
  adminRole: string;
  adminActions: string;
  adminRoleAdmin: string;
  adminRoleUser: string;
  adminEdit: string;
  adminSave: string;
  adminDelete: string;
  adminView: string;
  adminCreatedBy: string;
  adminMembers: string;
  adminExpenses: string;
  adminTotal: string;
  adminErrorAllFields: string;
  adminErrorPin: string;
  adminErrorPhone: string;
  adminErrorUserHasTrips: string;
  adminDeleteTrip: string;
  // access log
  adminAccessLog: string;
  adminAccessWho: string;
  adminAccessIp: string;
  adminAccessWhen: string;
  adminAccessResult: string;
  adminAccessOk: string;
  adminAccessFail: string;
  // settings
  navSettings: string;
  settingsTitle: string;
  settingsProfile: string;
  settingsName: string;
  settingsNameHint: string;
  settingsNameSuccess: string;
  settingsErrorName: string;
  settingsPinTitle: string;
  settingsCurrentPin: string;
  settingsNewPin: string;
  settingsConfirmPin: string;
  settingsSave: string;
  settingsErrorCurrent: string;
  settingsErrorMatch: string;
  settingsErrorFormat: string;
  settingsSuccess: string;
  // lang switcher
  langLabel: string;
}

const en: Translations = {
  navAdmin: 'Admin',
  navLogout: 'Log out',
  loginTitle: 'Telechizapp',
  loginSubtitle: 'Don\'t get telechized',
  loginPhone: 'Phone number',
  loginPin: 'PIN',
  loginPinPlaceholder: '4–6 digits',
  loginSubmit: 'Log in',
  loginErrorRequired: 'Phone and PIN are required.',
  loginErrorInvalid: 'Invalid phone number or PIN.',
  loginGoogle: 'Continue with Google',
  loginGoogleHint: 'Sign in with your Google account to get started.',
  loginAdminAccess: 'Admin access',
  loginErrorGoogle: 'Google sign-in failed. Please try again.',
  loginErrorUnverified: 'Your Google email address is not verified.',
  loginErrorGoogleDisabled: 'Google sign-in is not configured on this server.',
  loginErrorAdminOnly: 'PIN login is for admins only — please use Google.',
  dashTitle: 'My Trips',
  dashNewTrip: '+ New Trip',
  dashExpenses: 'expenses',
  dashNoTrips: 'No trips yet.',
  dashCreateFirst: 'Create your first trip',
  tripFormTitle: 'New Trip',
  tripFormBack: '← Back',
  tripFormName: 'Trip name',
  tripFormNamePlaceholder: 'e.g. Summer road trip 2025',
  tripFormMembers: 'Members',
  tripFormMembersHint: 'You are automatically included.',
  tripFormCreate: 'Create trip',
  tripFormErrorName: 'Trip name is required.',
  tripBack: '← Trips',
  tripAddExpense: '+ Add expense',
  tripMembers: 'members',
  tripManageMembers: 'Manage members',
  tripCurrentMembers: 'Current members',
  tripAddMembers: 'Add to this trip',
  tripAddMembersSubmit: 'Add selected',
  tripNoUsersToAdd: 'Everyone already belongs to this trip.',
  tripInviteLink: 'Invite link',
  tripInviteHint: 'Anyone with this link can sign in with Google and join this trip.',
  tripInviteCreate: 'Create invite link',
  tripInviteCopy: 'Copy',
  tripInviteCopied: 'Copied',
  tripInviteRevoke: 'Revoke',
  tripInviteExpires: 'Expires',
  tripInviteNone: 'No active invite link.',
  tripInviteUses: 'joined',
  tripAdminBadge: 'Trip admin',
  tripMakeAdmin: 'Make trip admin',
  tripRemoveAdmin: 'Remove trip admin',
  tripClosed: 'Closed',
  tripClose: 'Close trip',
  tripReopen: 'Reopen trip',
  tripCloseConfirm: 'Close this trip? No new expenses can be added until it is reopened.',
  tripClosedExpenseBlocked: 'This trip is closed. Reopen it before adding an expense.',
  tripCloseToSettle: 'Close the trip to let both sides confirm payments.',
  tripSettlementPaid: 'Payment sent',
  tripSettlementReceived: 'Payment received',
  tripSettlementDone: 'Paid off',
  tripMarkPaid: 'I paid',
  tripMarkReceived: 'I received it',
  tripAdminConfirm: 'Confirm transaction',
  tripAdminConfirmPrompt: 'Confirm this transaction on behalf of both people?',
  inviteTitle: 'You have been invited',
  inviteSubtitle: 'Join this trip on Telechizapp:',
  inviteJoinHint: 'Sign in and you will be added to the trip automatically.',
  inviteSignIn: 'Go to sign in',
  inviteInvalidTitle: 'Invite not valid',
  inviteInvalidBody: 'This invite link has expired or been revoked. Ask an admin for a new one.',
  tripSettlements: 'Settlement Plan',
  tripAllSettled: 'All settled up!',
  tripBalances: 'Balances',
  tripPaid: 'Paid',
  tripOwes: 'Owes',
  tripExpenses: 'Expenses',
  tripPaidBy: 'Paid by',
  tripSplit: 'Split:',
  tripDelete: 'Delete',
  tripNoExpenses: 'No expenses yet.',
  tripAddOne: 'Add one!',
  expTitle: 'Add Expense',
  expEditTitle: 'Edit Expense',
  expBack: '← Back',
  expDescription: 'Description',
  expDescPlaceholder: "e.g. Dinner at Mamma's",
  expAmount: 'Amount',
  expDate: 'Date',
  expPaidBy: 'Paid by',
  expSplitBetween: 'Split between',
  expSubmit: 'Add expense',
  expUpdate: 'Save changes',
  expError: 'All fields are required and amount must be positive.',
  expType: 'Type',
  expTypeStandard: 'Standard',
  expTypeAccommodation: 'Accommodation',
  expFrom: 'Check-in',
  expTo: 'Check-out',
  expCheckoutHint: 'Check-out night is not counted.',
  expWhoStays: 'Who stays each night?',
  expPickDatesFirst: 'Pick check-in and check-out to assign nights.',
  expNights: 'nights',
  expErrorDateRange: 'Check-out must be after check-in.',
  expErrorEmptyNight: 'Every night must have at least one person staying.',
  tripEdit: 'Edit',
  adminTitle: 'Admin Panel',
  adminAddUser: 'Add User',
  adminPhone: 'Phone',
  adminEmail: 'Email',
  adminName: 'Name',
  adminPin: 'PIN',
  adminNewPin: 'New PIN (optional)',
  adminAdd: 'Add',
  adminUsers: 'Users',
  adminTrips: 'All Trips',
  adminRole: 'Role',
  adminActions: 'Actions',
  adminRoleAdmin: 'Admin',
  adminRoleUser: 'User',
  adminEdit: 'Edit',
  adminSave: 'Save',
  adminDelete: 'Delete',
  adminView: 'View',
  adminCreatedBy: 'Created by',
  adminMembers: 'Members',
  adminExpenses: 'Expenses',
  adminTotal: 'Total',
  adminErrorAllFields: 'All fields required.',
  adminErrorPin: 'PIN must be 4–6 digits.',
  adminErrorPhone: 'Phone number already in use.',
  adminErrorUserHasTrips: 'Cannot delete user: they have trips. Delete their trips first.',
  adminDeleteTrip: 'Delete trip',
  adminAccessLog: 'Access Log (last 2 days)',
  adminAccessWho: 'Who',
  adminAccessIp: 'IP',
  adminAccessWhen: 'When',
  adminAccessResult: 'Result',
  adminAccessOk: 'OK',
  adminAccessFail: 'Failed',
  navSettings: 'Settings',
  settingsTitle: 'Change PIN',
  settingsProfile: 'Profile',
  settingsName: 'Your name',
  settingsNameHint: 'This is how you appear in trips, expenses and balances.',
  settingsNameSuccess: 'Name updated.',
  settingsErrorName: 'Name cannot be empty.',
  settingsPinTitle: 'Change PIN',
  settingsCurrentPin: 'Current PIN',
  settingsNewPin: 'New PIN',
  settingsConfirmPin: 'Confirm new PIN',
  settingsSave: 'Save',
  settingsErrorCurrent: 'Current PIN is incorrect.',
  settingsErrorMatch: 'New PINs do not match.',
  settingsErrorFormat: 'PIN must be 4–6 digits.',
  settingsSuccess: 'PIN updated successfully.',
  langLabel: 'Language',
};

const es: Translations = {
  navAdmin: 'Admin',
  navLogout: 'Salir',
  loginTitle: 'Telechizapp',
  loginSubtitle: 'Que no te telechizen',
  loginPhone: 'Número de teléfono',
  loginPin: 'PIN',
  loginPinPlaceholder: '4–6 dígitos',
  loginSubmit: 'Entrar',
  loginErrorRequired: 'El teléfono y el PIN son obligatorios.',
  loginErrorInvalid: 'Teléfono o PIN incorrectos.',
  loginGoogle: 'Continuar con Google',
  loginGoogleHint: 'Inicia sesión con tu cuenta de Google para empezar.',
  loginAdminAccess: 'Acceso de administrador',
  loginErrorGoogle: 'No se pudo iniciar sesión con Google. Inténtalo de nuevo.',
  loginErrorUnverified: 'Tu dirección de Google no está verificada.',
  loginErrorGoogleDisabled: 'El acceso con Google no está configurado en este servidor.',
  loginErrorAdminOnly: 'El acceso por PIN es solo para administradores — usa Google.',
  dashTitle: 'Mis viajes',
  dashNewTrip: '+ Nuevo viaje',
  dashExpenses: 'gastos',
  dashNoTrips: 'Sin viajes todavía.',
  dashCreateFirst: 'Crea tu primer viaje',
  tripFormTitle: 'Nuevo viaje',
  tripFormBack: '← Volver',
  tripFormName: 'Nombre del viaje',
  tripFormNamePlaceholder: 'p.ej. Viaje de verano 2025',
  tripFormMembers: 'Participantes',
  tripFormMembersHint: 'Tú estás incluido automáticamente.',
  tripFormCreate: 'Crear viaje',
  tripFormErrorName: 'El nombre del viaje es obligatorio.',
  tripBack: '← Viajes',
  tripAddExpense: '+ Añadir gasto',
  tripMembers: 'participantes',
  tripManageMembers: 'Gestionar participantes',
  tripCurrentMembers: 'Participantes actuales',
  tripAddMembers: 'Añadir a este viaje',
  tripAddMembersSubmit: 'Añadir seleccionados',
  tripNoUsersToAdd: 'Todos los usuarios ya están en este viaje.',
  tripInviteLink: 'Enlace de invitación',
  tripInviteHint: 'Cualquiera con este enlace puede entrar con Google y unirse a este viaje.',
  tripInviteCreate: 'Crear enlace de invitación',
  tripInviteCopy: 'Copiar',
  tripInviteCopied: 'Copiado',
  tripInviteRevoke: 'Revocar',
  tripInviteExpires: 'Caduca',
  tripInviteNone: 'No hay ningún enlace activo.',
  tripInviteUses: 'se han unido',
  tripAdminBadge: 'Admin del viaje',
  tripMakeAdmin: 'Hacer admin',
  tripRemoveAdmin: 'Quitar admin',
  tripClosed: 'Cerrado',
  tripClose: 'Cerrar viaje',
  tripReopen: 'Reabrir viaje',
  tripCloseConfirm: '¿Cerrar este viaje? No se podrán añadir gastos hasta que se vuelva a abrir.',
  tripClosedExpenseBlocked: 'Este viaje está cerrado. Vuelve a abrirlo antes de añadir un gasto.',
  tripCloseToSettle: 'Cierra el viaje para que ambas partes puedan confirmar los pagos.',
  tripSettlementPaid: 'Pago enviado',
  tripSettlementReceived: 'Pago recibido',
  tripSettlementDone: 'Saldado',
  tripMarkPaid: 'He pagado',
  tripMarkReceived: 'Lo he recibido',
  tripAdminConfirm: 'Confirmar transacción',
  tripAdminConfirmPrompt: '¿Confirmar esta transacción en nombre de ambas personas?',
  inviteTitle: 'Te han invitado',
  inviteSubtitle: 'Únete a este viaje en Telechizapp:',
  inviteJoinHint: 'Inicia sesión y te añadiremos al viaje automáticamente.',
  inviteSignIn: 'Ir al inicio de sesión',
  inviteInvalidTitle: 'Invitación no válida',
  inviteInvalidBody: 'Este enlace ha caducado o ha sido revocado. Pide uno nuevo a un administrador.',
  tripSettlements: 'Plan de liquidación',
  tripAllSettled: '¡Todo saldado!',
  tripBalances: 'Balances',
  tripPaid: 'Pagó',
  tripOwes: 'Debe',
  tripExpenses: 'Gastos',
  tripPaidBy: 'Pagó',
  tripSplit: 'Dividido:',
  tripDelete: 'Eliminar',
  tripNoExpenses: 'Sin gastos todavía.',
  tripAddOne: '¡Añade uno!',
  expTitle: 'Añadir gasto',
  expEditTitle: 'Editar gasto',
  expBack: '← Volver',
  expDescription: 'Descripción',
  expDescPlaceholder: 'p.ej. Cena en casa de Mamá',
  expAmount: 'Importe',
  expDate: 'Fecha',
  expPaidBy: 'Pagado por',
  expSplitBetween: 'Dividir entre',
  expSubmit: 'Añadir gasto',
  expUpdate: 'Guardar cambios',
  expError: 'Todos los campos son obligatorios y el importe debe ser positivo.',
  expType: 'Tipo',
  expTypeStandard: 'Normal',
  expTypeAccommodation: 'Alojamiento',
  expFrom: 'Entrada',
  expTo: 'Salida',
  expCheckoutHint: 'La noche de salida no cuenta.',
  expWhoStays: '¿Quién se queda cada noche?',
  expPickDatesFirst: 'Elige entrada y salida para asignar noches.',
  expNights: 'noches',
  expErrorDateRange: 'La salida debe ser posterior a la entrada.',
  expErrorEmptyNight: 'Cada noche debe tener al menos una persona.',
  tripEdit: 'Editar',
  adminTitle: 'Panel de administración',
  adminAddUser: 'Añadir usuario',
  adminPhone: 'Teléfono',
  adminEmail: 'Correo',
  adminName: 'Nombre',
  adminPin: 'PIN',
  adminNewPin: 'Nuevo PIN (opcional)',
  adminAdd: 'Añadir',
  adminUsers: 'Usuarios',
  adminTrips: 'Todos los viajes',
  adminRole: 'Rol',
  adminActions: 'Acciones',
  adminRoleAdmin: 'Admin',
  adminRoleUser: 'Usuario',
  adminEdit: 'Editar',
  adminSave: 'Guardar',
  adminDelete: 'Eliminar',
  adminView: 'Ver',
  adminCreatedBy: 'Creado por',
  adminMembers: 'Participantes',
  adminExpenses: 'Gastos',
  adminTotal: 'Total',
  adminErrorAllFields: 'Todos los campos son obligatorios.',
  adminErrorPin: 'El PIN debe tener 4–6 dígitos.',
  adminErrorPhone: 'Ese número de teléfono ya está en uso.',
  adminErrorUserHasTrips: 'No se puede eliminar el usuario: tiene viajes. Elimina sus viajes primero.',
  adminDeleteTrip: 'Eliminar viaje',
  adminAccessLog: 'Registro de accesos (últimos 2 días)',
  adminAccessWho: 'Quién',
  adminAccessIp: 'IP',
  adminAccessWhen: 'Cuándo',
  adminAccessResult: 'Resultado',
  adminAccessOk: 'OK',
  adminAccessFail: 'Fallido',
  navSettings: 'Ajustes',
  settingsTitle: 'Cambiar PIN',
  settingsProfile: 'Perfil',
  settingsName: 'Tu nombre',
  settingsNameHint: 'Así apareces en los viajes, gastos y balances.',
  settingsNameSuccess: 'Nombre actualizado.',
  settingsErrorName: 'El nombre no puede estar vacío.',
  settingsPinTitle: 'Cambiar PIN',
  settingsCurrentPin: 'PIN actual',
  settingsNewPin: 'Nuevo PIN',
  settingsConfirmPin: 'Confirmar nuevo PIN',
  settingsSave: 'Guardar',
  settingsErrorCurrent: 'El PIN actual es incorrecto.',
  settingsErrorMatch: 'Los nuevos PINs no coinciden.',
  settingsErrorFormat: 'El PIN debe tener 4–6 dígitos.',
  settingsSuccess: 'PIN actualizado correctamente.',
  langLabel: 'Idioma',
};


export const SUPPORTED_LANGS: Lang[] = ['en', 'es'];
export const LANG_NAMES: Record<Lang, string> = { en: 'English', es: 'Español' };

const translations: Record<Lang, Translations> = { en, es };

export function getTranslations(lang: Lang): Translations {
  return translations[lang] ?? translations.en;
}

export function detectLang(cookieLang: string | undefined, acceptLanguage: string | undefined): Lang {
  if (cookieLang && SUPPORTED_LANGS.includes(cookieLang as Lang)) {
    return cookieLang as Lang;
  }
  if (acceptLanguage) {
    // Parse Accept-Language header: "es-ES,es;q=0.9,en;q=0.8"
    const preferred = acceptLanguage
      .split(',')
      .map(part => part.trim().split(';')[0].trim().slice(0, 2).toLowerCase())
      .find(code => SUPPORTED_LANGS.includes(code as Lang));
    if (preferred) return preferred as Lang;
  }
  return 'en';
}
