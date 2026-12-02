import { defineStorage } from '@aws-amplify/backend';

export const storage = defineStorage({
  name: 'communityEventPhotos',
  access: (allow) => ({
    'events/*': [
      allow.authenticated.to(['read']),
      allow.groups(['CommunityAdmins']).to(['read', 'write', 'delete']),
    ],
  }),
});
