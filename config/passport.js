const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20');
const SpotifyStrategy = require('passport-spotify').Strategy;
const crypto = require('crypto');
const { findOrCreateUser, upsertSpotifyTokens, upsertYouTubeTokens } = require('../db/users');

// Required Render env vars: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
// Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client
// must list https://sturdybuddy.polsia.app/auth/google/callback as an
// authorized redirect URI. GOOGLE_CLIENT_SECRET must never be sent to the client.
const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const CALLBACK_URL = process.env.AUTH_CALLBACK_URL || 'https://sturdybuddy.polsia.app/auth/google/callback';

// Warn if credentials are missing — but don't block startup so the rest of the app still works
if (!CLIENT_ID || !CLIENT_SECRET) {
  console.warn('WARNING: GOOGLE_CLIENT_ID and/or GOOGLE_CLIENT_SECRET are not set. Google Sign-In will not work.');
}

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const { getUserById } = require('../db/users');
    const user = await getUserById(id);
    done(null, user);
  } catch (err) {
    done(err);
  }
});

if (CLIENT_ID && CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: CLIENT_ID,
        clientSecret: CLIENT_SECRET,
        callbackURL: CALLBACK_URL,
        scope: ['openid', 'profile', 'email']
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const user = await findOrCreateUser({
            googleId: profile.id,
            email: profile.emails?.[0]?.value || '',
            displayName: profile.displayName || '',
            avatarUrl: profile.photos?.[0]?.value || ''
          });
          done(null, user);
        } catch (err) {
          done(err);
        }
      }
    )
  );
}

// ── YouTube ──────────────────────────────────────────────────
if (CLIENT_ID && CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: CLIENT_ID,
        clientSecret: CLIENT_SECRET,
        callbackURL: CALLBACK_URL,
        scope: ['openid', 'profile', 'email', 'https://www.googleapis.com/auth/youtube.readonly']
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const user = await findOrCreateUser({
            googleId: profile.id,
            email: profile.emails?.[0]?.value || '',
            displayName: profile.displayName || '',
            avatarUrl: profile.photos?.[0]?.value || '',
            ytAccessToken: accessToken,
            ytRefreshToken: refreshToken
          });
          done(null, user);
        } catch (err) {
          done(err);
        }
      }
    )
  );
}

// ── Spotify ──────────────────────────────────────────────────
const SPOTIFY_CLIENT_ID = process.env.SPOTIFY_CLIENT_ID;
const SPOTIFY_CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET;
const SPOTIFY_CALLBACK_URL = process.env.AUTH_CALLBACK_URL || 'https://sturdybuddy.polsia.app/auth/spotify/callback';

if (SPOTIFY_CLIENT_ID && SPOTIFY_CLIENT_SECRET) {
  passport.use(
    new SpotifyStrategy(
      {
        clientID: SPOTIFY_CLIENT_ID,
        clientSecret: SPOTIFY_CLIENT_SECRET,
        callbackURL: SPOTIFY_CALLBACK_URL,
        scope: ['user-read-private', 'user-read-email', 'playlist-read-private', 'playlist-read-collaborative']
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const user = await findOrCreateUser({
            spotifyId: profile.id,
            spotifyAccessToken: accessToken,
            spotifyRefreshToken: refreshToken
          });
          done(null, user);
        } catch (err) {
          done(err);
        }
      }
    )
  );
}

module.exports = passport;
