export function isValidId(value) {
  if (
    typeof value !== 'string' &&
    typeof value !== 'number'
  ) {
    return false;
  }

  if (
    typeof value === 'number' &&
    !Number.isSafeInteger(value)
  ) {
    return false;
  }

  const text = String(value);

  return (
    /^[1-9]\d{0,18}$/.test(text) &&
    BigInt(text) <= 9223372036854775807n
  );
}

export function isValidDate(value) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value.startsWith('0000-')
  ) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

export function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export function handleRouteError(error, _req, res, next) {
  if (error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({
      message: error.message,
    });
  }

  if (error.code === '23503') {
    return res.status(400).json({
      message: 'Odabrana lokacija ili putovanje nije dostupno ovom korisniku',
    });
  }

  if (error.code === '23505') {
    return res.status(409).json({
      message: 'Već postoji posjet s tim redoslijedom za odabrani dan',
    });
  }

  if (
    error.code === '23514' ||
    error.code === '23502' ||
    error.code === '22007' ||
    error.code === '22008'
  ) {
    return res.status(400).json({
      message: 'Podaci nisu valjani. Provjeri datume, ocjenu i redoslijed.',
    });
  }

  next(error);
}