import { AppError } from '../utils/apiResponse.js';

const OBJECT_ID_PATTERN = /^[0-9a-f]{24}$/i;

export function objectIdParam(paramName) {
  return (req, _res, next) => {
    if (!OBJECT_ID_PATTERN.test(req.params[paramName] || '')) {
      return next(
        new AppError(400, 'INVALID_ID', `Invalid "${paramName}" identifier.`)
      );
    }

    return next();
  };
}
