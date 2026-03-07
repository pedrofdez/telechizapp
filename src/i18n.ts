export type Lang = 'en' | 'es' | 'fr';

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
  expBack: string;
  expDescription: string;
  expDescPlaceholder: string;
  expAmount: string;
  expDate: string;
  expPaidBy: string;
  expSplitBetween: string;
  expSubmit: string;
  expError: string;
  // admin
  adminTitle: string;
  adminAddUser: string;
  adminPhone: string;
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
  // settings
  navSettings: string;
  settingsTitle: string;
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
  loginSubtitle: 'Track expenses, settle up easily',
  loginPhone: 'Phone number',
  loginPin: 'PIN',
  loginPinPlaceholder: '4–6 digits',
  loginSubmit: 'Log in',
  loginErrorRequired: 'Phone and PIN are required.',
  loginErrorInvalid: 'Invalid phone number or PIN.',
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
  expBack: '← Back',
  expDescription: 'Description',
  expDescPlaceholder: "e.g. Dinner at Mamma's",
  expAmount: 'Amount',
  expDate: 'Date',
  expPaidBy: 'Paid by',
  expSplitBetween: 'Split between',
  expSubmit: 'Add expense',
  expError: 'All fields are required and amount must be positive.',
  adminTitle: 'Admin Panel',
  adminAddUser: 'Add User',
  adminPhone: 'Phone',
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
  navSettings: 'Settings',
  settingsTitle: 'Change PIN',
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
  loginSubtitle: 'Lleva los gastos, salda las cuentas fácilmente',
  loginPhone: 'Número de teléfono',
  loginPin: 'PIN',
  loginPinPlaceholder: '4–6 dígitos',
  loginSubmit: 'Entrar',
  loginErrorRequired: 'El teléfono y el PIN son obligatorios.',
  loginErrorInvalid: 'Teléfono o PIN incorrectos.',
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
  expBack: '← Volver',
  expDescription: 'Descripción',
  expDescPlaceholder: 'p.ej. Cena en casa de Mamá',
  expAmount: 'Importe',
  expDate: 'Fecha',
  expPaidBy: 'Pagado por',
  expSplitBetween: 'Dividir entre',
  expSubmit: 'Añadir gasto',
  expError: 'Todos los campos son obligatorios y el importe debe ser positivo.',
  adminTitle: 'Panel de administración',
  adminAddUser: 'Añadir usuario',
  adminPhone: 'Teléfono',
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
  navSettings: 'Ajustes',
  settingsTitle: 'Cambiar PIN',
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

const fr: Translations = {
  navAdmin: 'Admin',
  navLogout: 'Déconnexion',
  loginTitle: 'Telechizapp',
  loginSubtitle: 'Suivez vos dépenses, réglez facilement',
  loginPhone: 'Numéro de téléphone',
  loginPin: 'Code PIN',
  loginPinPlaceholder: '4–6 chiffres',
  loginSubmit: 'Se connecter',
  loginErrorRequired: 'Le téléphone et le PIN sont requis.',
  loginErrorInvalid: 'Numéro de téléphone ou PIN incorrect.',
  dashTitle: 'Mes voyages',
  dashNewTrip: '+ Nouveau voyage',
  dashExpenses: 'dépenses',
  dashNoTrips: 'Aucun voyage pour l\'instant.',
  dashCreateFirst: 'Créez votre premier voyage',
  tripFormTitle: 'Nouveau voyage',
  tripFormBack: '← Retour',
  tripFormName: 'Nom du voyage',
  tripFormNamePlaceholder: 'ex. Voyage d\'été 2025',
  tripFormMembers: 'Participants',
  tripFormMembersHint: 'Vous êtes automatiquement inclus.',
  tripFormCreate: 'Créer le voyage',
  tripFormErrorName: 'Le nom du voyage est requis.',
  tripBack: '← Voyages',
  tripAddExpense: '+ Ajouter une dépense',
  tripMembers: 'participants',
  tripSettlements: 'Plan de remboursement',
  tripAllSettled: 'Tout est réglé !',
  tripBalances: 'Soldes',
  tripPaid: 'Payé',
  tripOwes: 'Doit',
  tripExpenses: 'Dépenses',
  tripPaidBy: 'Payé par',
  tripSplit: 'Réparti :',
  tripDelete: 'Supprimer',
  tripNoExpenses: 'Aucune dépense pour l\'instant.',
  tripAddOne: 'Ajoutez-en une !',
  expTitle: 'Ajouter une dépense',
  expBack: '← Retour',
  expDescription: 'Description',
  expDescPlaceholder: 'ex. Dîner chez Mamma',
  expAmount: 'Montant',
  expDate: 'Date',
  expPaidBy: 'Payé par',
  expSplitBetween: 'Répartir entre',
  expSubmit: 'Ajouter la dépense',
  expError: 'Tous les champs sont requis et le montant doit être positif.',
  adminTitle: 'Panneau d\'administration',
  adminAddUser: 'Ajouter un utilisateur',
  adminPhone: 'Téléphone',
  adminName: 'Nom',
  adminPin: 'PIN',
  adminNewPin: 'Nouveau PIN (optionnel)',
  adminAdd: 'Ajouter',
  adminUsers: 'Utilisateurs',
  adminTrips: 'Tous les voyages',
  adminRole: 'Rôle',
  adminActions: 'Actions',
  adminRoleAdmin: 'Admin',
  adminRoleUser: 'Utilisateur',
  adminEdit: 'Modifier',
  adminSave: 'Enregistrer',
  adminDelete: 'Supprimer',
  adminView: 'Voir',
  adminCreatedBy: 'Créé par',
  adminMembers: 'Participants',
  adminExpenses: 'Dépenses',
  adminTotal: 'Total',
  adminErrorAllFields: 'Tous les champs sont requis.',
  adminErrorPin: 'Le PIN doit comporter 4 à 6 chiffres.',
  adminErrorPhone: 'Ce numéro de téléphone est déjà utilisé.',
  adminErrorUserHasTrips: 'Impossible de supprimer l\'utilisateur : il a des voyages. Supprimez ses voyages d\'abord.',
  adminDeleteTrip: 'Supprimer le voyage',
  navSettings: 'Paramètres',
  settingsTitle: 'Changer le PIN',
  settingsCurrentPin: 'PIN actuel',
  settingsNewPin: 'Nouveau PIN',
  settingsConfirmPin: 'Confirmer le nouveau PIN',
  settingsSave: 'Enregistrer',
  settingsErrorCurrent: 'Le PIN actuel est incorrect.',
  settingsErrorMatch: 'Les nouveaux PINs ne correspondent pas.',
  settingsErrorFormat: 'Le PIN doit comporter 4 à 6 chiffres.',
  settingsSuccess: 'PIN mis à jour avec succès.',
  langLabel: 'Langue',
};

export const SUPPORTED_LANGS: Lang[] = ['en', 'es', 'fr'];
export const LANG_NAMES: Record<Lang, string> = { en: 'English', es: 'Español', fr: 'Français' };

const translations: Record<Lang, Translations> = { en, es, fr };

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
