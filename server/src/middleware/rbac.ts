import type { NextFunction, Request, Response } from 'express';
import { AppError } from './errorHandler.js';

export function requireLeader(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) {
    next(new AppError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập'));
    return;
  }
  if (req.user.role !== 'LEADER') {
    next(
      new AppError(
        403,
        'FORBIDDEN',
        'Chỉ Nhóm trưởng mới có quyền thực hiện thao tác này'
      )
    );
    return;
  }
  next();
}
