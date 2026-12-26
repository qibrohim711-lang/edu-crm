import { Language, RoleName } from '@prisma/client';

export interface AuthUser {
  id: string;
  username: string;
  role: RoleName;
  firstName: string;
  lastName: string;
  preferredLanguage: Language;
  isDemo: boolean;
}

export interface AuthenticatedStudent {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  preferredLanguage: Language;
  isDemo: boolean;
}

export interface StudentRequest extends Request {
  student: AuthenticatedStudent;
}

export interface RequestWithUser extends Request {
  user: AuthUser;
}
