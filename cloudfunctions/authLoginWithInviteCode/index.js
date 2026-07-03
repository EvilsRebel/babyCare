const crypto = require('crypto');
const cloudbase = require('@cloudbase/node-sdk');

const app = cloudbase.init({ env: cloudbase.SYMBOL_CURRENT_ENV });
const db = app.database();
const command = db.command;

exports.main = async function main(event = {}, context = {}) {
  try {
    const loginIdentity = getLoginIdentity(cloudbase.getCloudbaseContext(context));
    const inviteCode = normalizeInviteCode(event.inviteCode);

    if (!inviteCode) {
      throw createInviteError('INVITE_CODE_REQUIRED');
    }

    const now = new Date();
    const codeHash = hashInviteCode(inviteCode);
    const inviteCodeRecord = await findInviteCodeByHash(codeHash);
    assertInviteCodeAvailable(inviteCodeRecord, now);

    const family = await findFamily(inviteCodeRecord.familyId);

    if (!family) {
      throw createInviteError('INVITE_CODE_INVALID');
    }

    const user = await saveUser({
      openId: loginIdentity,
      nickname: createNickname(event.displayName),
      avatarUrl: '',
      defaultFamilyId: family.id,
      createdAt: now,
      updatedAt: now,
    });

    const existingMember = await findActiveMember(family.id, user.id);

    if (!existingMember) {
      const consumedInviteCode = await consumeInviteCode(inviteCodeRecord.id, inviteCodeRecord.maxUses, now);

      if (!consumedInviteCode) {
        throw createInviteError('INVITE_CODE_LIMIT_REACHED');
      }

      await createMember({
        familyId: family.id,
        userId: user.id,
        role: inviteCodeRecord.role,
        status: 'active',
        createdAt: now,
      });
    }

    return { user, defaultFamilyId: family.id, needsOnboarding: false };
  } catch (error) {
    if (error && error.code) {
      throw error;
    }

    throw error;
  }
};

function getLoginIdentity(context) {
  const loginIdentity = context.TCB_UUID || context.TCB_CUSTOM_USER_ID || context.WX_OPENID || context.uid || context.openId || context.OPENID || context.FROM_OPENID;

  if (!loginIdentity) {
    throw { code: 'UNAUTHENTICATED', message: 'UNAUTHENTICATED' };
  }

  return loginIdentity;
}

function normalizeInviteCode(inviteCode) {
  return String(inviteCode || '').trim().toUpperCase();
}

function hashInviteCode(inviteCode) {
  return crypto.createHash('sha256').update(inviteCode).digest('hex');
}

async function findInviteCodeByHash(codeHash) {
  const { data } = await db.collection('invite_codes').where({ codeHash }).get();

  return toInviteCode(data[0]);
}

async function findFamily(familyId) {
  const { data } = await db.collection('families').where({ id: familyId }).get();

  return toFamily(data[0]);
}

async function saveUser(input) {
  const users = db.collection('users');
  const { data } = await users.where({ openId: input.openId }).get();
  const existingUser = data[0];

  if (existingUser) {
    const userId = getRecordId(existingUser);
    await users.doc(userId).update({ ...input, id: userId });

    return { id: userId, ...input };
  }

  const created = await users.add(input);
  const userId = created.id || created._id;

  if (!userId) {
    throw new Error('USER_CREATE_FAILED');
  }

  await users.doc(userId).update({ id: userId });

  return { id: userId, ...input };
}

async function findActiveMember(familyId, userId) {
  const { data } = await db.collection('family_members').where({ familyId, userId, status: 'active' }).get();

  return toFamilyMember(data[0]);
}

async function createMember(input) {
  const members = db.collection('family_members');
  const created = await members.add(input);
  const memberId = created.id || created._id;

  if (!memberId) {
    throw new Error('MEMBER_CREATE_FAILED');
  }

  await members.doc(memberId).update({ id: memberId });

  return { id: memberId, ...input };
}

async function consumeInviteCode(inviteCodeId, maxUses, now) {
  const inviteCodes = db.collection('invite_codes');
  const { updated } = await inviteCodes
    .where({ id: inviteCodeId, status: 'active', usedCount: command.lt(maxUses) })
    .update({ usedCount: command.inc(1), updatedAt: now });

  if (!updated) {
    return null;
  }

  const { data } = await inviteCodes.where({ id: inviteCodeId }).get();
  const inviteCode = toInviteCode(data[0]);

  if (!inviteCode || inviteCode.usedCount > inviteCode.maxUses) {
    return null;
  }

  return inviteCode;
}

function assertInviteCodeAvailable(inviteCode, now) {
  if (!inviteCode) {
    throw createInviteError('INVITE_CODE_INVALID');
  }

  if (inviteCode.status === 'disabled') {
    throw createInviteError('INVITE_CODE_DISABLED');
  }

  if (inviteCode.expiresAt < now) {
    throw createInviteError('INVITE_CODE_EXPIRED');
  }

  if (inviteCode.usedCount >= inviteCode.maxUses) {
    throw createInviteError('INVITE_CODE_LIMIT_REACHED');
  }
}

function createNickname(displayName) {
  const nickname = typeof displayName === 'string' ? displayName.trim() : '';

  return nickname || '家庭成员';
}

function createInviteError(code) {
  return { code, message: code };
}

function toInviteCode(input) {
  if (!input) {
    return null;
  }

  return {
    id: input.id || input._id,
    familyId: input.familyId,
    codeHash: input.codeHash,
    role: input.role,
    status: input.status,
    expiresAt: new Date(input.expiresAt),
    maxUses: input.maxUses,
    usedCount: input.usedCount,
    createdBy: input.createdBy,
    createdAt: new Date(input.createdAt),
    updatedAt: new Date(input.updatedAt),
  };
}

function toFamily(input) {
  if (!input) {
    return null;
  }

  return {
    id: input.id || input._id,
    name: input.name,
    createdBy: input.createdBy,
    createdAt: new Date(input.createdAt),
    updatedAt: new Date(input.updatedAt),
  };
}

function toFamilyMember(input) {
  if (!input) {
    return null;
  }

  return {
    id: input.id || input._id,
    familyId: input.familyId,
    userId: input.userId,
    role: input.role,
    status: input.status,
    createdAt: new Date(input.createdAt),
  };
}

function getRecordId(input) {
  const id = input.id || input._id;

  if (!id) {
    throw new Error('DOCUMENT_ID_MISSING');
  }

  return id;
}
