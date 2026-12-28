import jwt from 'jsonwebtoken';

const secret = process.env.JWT_SECRET;

if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
  throw new Error('Postavi generirani JWT_SECRET u .env datoteci');
}

export function createToken(userId) {
  return jwt.sign({}, secret, {
    algorithm: 'HS256',
    subject: String(userId),
    expiresIn: '2h',
  });
}

export function requireAuth(req, res, next){
  const authorization = req.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)$/i.exec(authorization);

  if(!match){
    return res.status(401).json({
      message: "Potrebna je prijava"
    })
  }

  let payload;

  try{
    payload = jwt.verify(match[1], secret, {
      algorithms: ["HS256"]
    })
  }catch{
    return res.status(401).json({
      message: "Token nije valjan ili je istekao"
    })
  }

  if(!payload || typeof payload !== "object" || typeof payload.sub !== "string" || !/^[1-9]\d{0,18}$/.test(payload.sub)){
    return res.status(401).json({
      message: "Neispravan token"
    });
  }

  req.user = {
    id: payload.sub
  };

  next();
}