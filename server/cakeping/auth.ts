import type { NextFunction, Request, Response } from 'express';
import { verifyFirebaseBearerToken } from '../firebase-token.ts';
import { getOrCreateUser } from './repository.ts';
import { verifyJwtSession } from './jwtSession.ts';
import { logger } from './logger.ts';

export interface AuthenticatedUser {
  uid: string;
  email: string;
  displayName?: string | null;
  role: string;
  authMethod: 'jwt' | 'firebase';
  sessionId?: string;
  tokenExp?: number;
}

export interface AuthRequest extends Request {
  user?: AuthenticatedUser;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    await logger.warn('auth', 'missing_authorization_header', 'Rejected unauthenticated request', {
      metadata: { path: req.path, method: req.method },
    });
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is empty.' });
    return;
  }

  // 1. Attempt fast verification as CakePing JWT session token
  try {
    const session = await verifyJwtSession(token);
    req.user = {
      uid: session.sub,
      email: session.email,
      displayName: session.displayName ?? null,
      role: session.role,
      authMethod: 'jwt',
      sessionId: session.jti,
      tokenExp: session.exp,
    };
    next();
    return;
  } catch {
    // Fall through to Firebase ID token verification
  }

  // 2. Fallback: verify as Firebase ID token
  try {
    const decoded = await verifyFirebaseBearerToken(req);
    if (!decoded) {
      throw new Error('Invalid Firebase ID token');
    }
    const email = decoded.email ?? `${decoded.uid}@users.cakeping.local`;
    await getOrCreateUser(decoded.uid, email, decoded.name ?? null, null);
    req.user = {
      uid: decoded.uid,
      email,
      displayName: decoded.name ?? null,
      role: 'admin',
      authMethod: 'firebase',
    };
    next();
  } catch (error) {
    await logger.warn('auth', 'invalid_token', 'Rejected invalid bearer token', {
      metadata: {
        path: req.path,
        method: req.method,
        reason: error instanceof Error ? error.message : 'unknown',
      },
    });
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
};
