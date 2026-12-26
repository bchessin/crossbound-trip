// Public by design: a CloudKit web token only lets a browser do what anyone signed out may do, which is to read a record it
// already has the name of. Made in CloudKit Console, under Tokens & Keys, one for each environment.
export const API_TOKENS = {
  production: '52598632cb37ae76677a22df2eb728d29012aee5cc449bf3507c86234097cb39',
  development: '4e8deff4018b820bc1127c27a83a786b371a360a24bd92e3be9e30e30f2cc6c7',
}

// The app's page in the App Store, once it has one. The button stays away until then.
export const APP_STORE = ''
