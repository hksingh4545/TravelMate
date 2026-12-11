import { randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const PROJECT_HOST = 'bzkdwowdhtaezjakzeac.supabase.co';
const PAGE_SIZE = 1000;
const ACCOUNTS = [
  { email: 'travelmate-authz-1@example.com', fullName: 'TravelMate Authz Owner' },
  { email: 'travelmate-authz-2@example.com', fullName: 'TravelMate Authz Admin' },
  { email: 'travelmate-authz-3@example.com', fullName: 'TravelMate Authz Member' },
  { email: 'travelmate-authz-4@example.com', fullName: 'TravelMate Authz Removed' },
  { email: 'travelmate-authz-5@example.com', fullName: 'TravelMate Authz Unrelated' },
];

const results = ACCOUNTS.map(({ email }) => ({
  email,
  creationStatus: 'not checked',
  profileStatus: 'not checked',
}));

function safeErrorSummary(error) {
  const fields = [];

  if (typeof error?.status === 'number') {
    fields.push(`HTTP ${error.status}`);
  }
  if (typeof error?.code === 'string' && /^[a-zA-Z0-9_-]+$/.test(error.code)) {
    fields.push(`code ${error.code}`);
  }

  return fields.length > 0 ? `request failed (${fields.join(', ')})` : 'request failed (details withheld)';
}

function printReport(message) {
  if (message) {
    console.error(message);
  }
  console.log('\nAuth fixture results:');
  for (const result of results) {
    console.log(
      `${result.email} | creation: ${result.creationStatus} | profile: ${result.profileStatus}`,
    );
  }
}

async function listExistingUsers(client) {
  const usersByEmail = new Map(ACCOUNTS.map(({ email }) => [email, []]));

  for (let page = 1; ; page += 1) {
    const { data, error } = await client.auth.admin.listUsers({
      page,
      perPage: PAGE_SIZE,
    });

    if (error) {
      throw error;
    }

    for (const user of data.users) {
      const email = user.email?.toLowerCase();
      if (email && usersByEmail.has(email)) {
        usersByEmail.get(email).push(user);
      }
    }

    if (data.users.length < PAGE_SIZE) {
      return usersByEmail;
    }
  }
}

async function verifyProfile(client, userId) {
  const { data, error } = await client
    .from('profiles')
    .select('id, full_name')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    return { status: `verification failed (${safeErrorSummary(error)})` };
  }
  if (!data) {
    return { status: 'missing' };
  }
  if (data.id !== userId) {
    return { status: 'UUID mismatch' };
  }
  if (typeof data.full_name !== 'string' || data.full_name.trim().length === 0) {
    return { status: 'blank full_name' };
  }

  return { status: 'verified' };
}

async function main() {
  if (process.env.CONFIRM_AUTH_FIXTURE_CREATION !== 'YES') {
    printReport('Not run: set CONFIRM_AUTH_FIXTURE_CREATION=YES only after reviewing this script.');
    return 1;
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  let serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    printReport('Not run: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must both be set.');
    return 1;
  }

  let url;
  try {
    url = new URL(supabaseUrl);
  } catch {
    printReport('Not run: SUPABASE_URL is invalid.');
    return 1;
  }

  if (
    url.protocol !== 'https:' ||
    url.hostname !== PROJECT_HOST ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    printReport(`Not run: SUPABASE_URL must target https://${PROJECT_HOST}/ exactly.`);
    return 1;
  }

  const client = createClient(url.origin, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
  serviceRoleKey = '';
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;

  let existingUsers;
  try {
    existingUsers = await listExistingUsers(client);
  } catch (error) {
    printReport(`Stopped before creating users: ${safeErrorSummary(error)}.`);
    return 1;
  }

  for (const result of results) {
    const users = existingUsers.get(result.email);
    if (users.length > 1) {
      result.creationStatus = 'ambiguous: multiple matching users';
      printReport('Stopped: an expected email matched multiple Auth users.');
      return 1;
    }
    if (users.length === 1) {
      result.creationStatus = 'existing';
    } else {
      result.creationStatus = 'not attempted';
    }
  }

  for (const result of results) {
    const user = existingUsers.get(result.email)[0];
    if (!user) {
      continue;
    }

    const profile = await verifyProfile(client, user.id);
    result.profileStatus = profile.status;

    if (profile.status !== 'verified') {
      printReport(`Stopped before creating users: existing account ${result.email} has no valid profile.`);
      return 1;
    }
  }

  for (const result of results) {
    if (result.creationStatus === 'existing') {
      continue;
    }

    const account = ACCOUNTS.find(({ email }) => email === result.email);
    let password = randomBytes(32).toString('hex');
    let createdUser;

    try {
      const { data, error } = await client.auth.admin.createUser({
        email: account.email,
        password,
        email_confirm: true,
        user_metadata: { full_name: account.fullName },
      });

      password = '';
      if (error) {
        result.creationStatus = `failed (${safeErrorSummary(error)})`;
        printReport(`Stopped after a user creation failure for ${result.email}.`);
        return 1;
      }

      createdUser = data.user;
      if (!createdUser) {
        result.creationStatus = 'failed (no user returned)';
        printReport(`Stopped after an unexpected Auth response for ${result.email}.`);
        return 1;
      }
    } catch (error) {
      password = '';
      result.creationStatus = `failed (${safeErrorSummary(error)})`;
      printReport(`Stopped after a user creation failure for ${result.email}.`);
      return 1;
    } finally {
      password = '';
    }

    result.creationStatus = 'created';
    const profile = await verifyProfile(client, createdUser.id);
    result.profileStatus = profile.status;

    if (profile.status !== 'verified') {
      printReport(`Stopped: the newly created account ${result.email} has no valid profile.`);
      return 1;
    }
  }

  printReport();
  return 0;
}

main()
  .then((exitCode) => {
    process.exitCode = exitCode;
  })
  .catch((error) => {
    printReport(`Stopped unexpectedly: ${safeErrorSummary(error)}.`);
    process.exitCode = 1;
  })
  .finally(() => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });
