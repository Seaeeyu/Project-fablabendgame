import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'fablab-rmutt-super-secret-key-2026';

export interface TokenPayload {
  userId: number;
  studentId: string;
  email: string;
  name: string;
  role: 'USER' | 'ADMIN' | 'SUPER_ADMIN';
  department?: string;
}

export function signToken(payload: TokenPayload, rememberMe = false): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: rememberMe ? '30d' : '1d' });
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch {
    return null;
  }
}
