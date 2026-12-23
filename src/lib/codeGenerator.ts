import type { BotConfig } from '../types';
import {
  DEFAULT_GUILD_ID,
  DEFAULT_QUEUE_CHANNEL_ID,
  DEFAULT_VOUCH_CHANNEL_ID,
  getLaceImage,
} from './defaults';

export interface GeneratedCodeOptions {
  sampleOrder: string;
  sampleReason: string;
  sampleUserId: string;
  sampleProofUrl: string;
}

export function generateDiscordJsBotCode(config: BotConfig, opts: GeneratedCodeOptions): string {
  const channelIdLiteral = config.channelId || DEFAULT_VOUCH_CHANNEL_ID;
  const queueChannelIdLiteral = DEFAULT_QUEUE_CHANNEL_ID;
  const laceFileName =
    config.laceStyle === 'black-bow'
      ? 'lace_black_bow.png'
      : config.laceStyle === 'white-bow'
        ? 'lace_white_bow.png'
        : '';

  const safeHeader = JSON.stringify(config.headerTemplate);
  const safeMention = JSON.stringify(config.mentionTemplate);
  const safeHeart = JSON.stringify(config.customHeartEmoji);
  const safeOrderLabel = JSON.stringify(config.orderLabel);
  const safeReasonPrefix = JSON.stringify(config.reasonPrefix);
  const safeFooter = JSON.stringify(config.footerText);
  const safeThumb = JSON.stringify(
    config.thumbnailUrl.startsWith('https://') ? config.thumbnailUrl : ''
  );

  return `// ${config.botName} — Coquette Discord Vouch & Queue Bot (discord.js v14)
// Pure #ffffff cute embeds with user avatar thumbnails, proof attachments & scalloped lace dividers
// Run: npm install discord.js dotenv

import 'dotenv/config';
import path from 'node:path';
import {
  AttachmentBuilder,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
} from 'discord.js';

const VOUCH_CONFIG = {
  guildId: process.env.DISCORD_GUILD_ID || ${JSON.stringify(DEFAULT_GUILD_ID)},
  channelId: process.env.VOUCH_CHANNEL_ID || ${JSON.stringify(channelIdLiteral)},
  queueChannelId: process.env.QUEUE_CHANNEL_ID || ${JSON.stringify(queueChannelIdLiteral)},
  embedColor: 0xffffff, // Strictly #ffffff cute embeds
  headerTemplate: ${safeHeader},
  mentionTemplate: ${safeMention},
  heartEmoji: ${safeHeart},
  orderLabel: ${safeOrderLabel},
  reasonPrefix: ${safeReasonPrefix},
  thumbnailUrl: ${safeThumb},
  footerText: ${safeFooter},
  laceAsset: ${JSON.stringify(laceFileName)},
};

const commands = [
  new SlashCommandBuilder()
    .setName('vouch')
    .setDescription('Post a cute #ffffff vouch embed with optional proof image')
    .addUserOption((opt) =>
      opt.setName('user').setDescription('Who you are vouching for').setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName('order').setDescription('Order item (e.g. ${opts.sampleOrder.replace(/"/g, '')})').setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName('reason').setDescription('Your cute review note').setRequired(true)
    )
    .addAttachmentOption((opt) =>
      opt.setName('proof').setDescription('Primary proof image screenshot').setRequired(false)
    )
    .addAttachmentOption((opt) =>
      opt.setName('proof2').setDescription('Second proof image (optional)').setRequired(false)
    )
    .addAttachmentOption((opt) =>
      opt.setName('proof3').setDescription('Third proof image (optional)').setRequired(false)
    )
    .toJSON(),
  new SlashCommandBuilder()
    .setName('queue')
    .setDescription('Post a cute #ffffff order update to the queue channel')
    .addUserOption((opt) =>
      opt.setName('user').setDescription('Customer').setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName('order').setDescription('Order item').setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName('note').setDescription('Queue status note').setRequired(true)
    )
    .toJSON(),
];

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once('ready', async () => {
  const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
  await rest.put(Routes.applicationCommands(client.user.id), { body: commands });
  console.log(\`Logged in as \${client.user.tag} — /vouch & /queue ready\`);
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === 'queue') {
    const targetUser = interaction.options.getUser('user', true);
    const orderItem = interaction.options.getString('order', true);
    const note = interaction.options.getString('note', true);
    const qChannel = await client.channels.fetch(VOUCH_CONFIG.queueChannelId);
    if (!qChannel || !qChannel.isTextBased()) {
      return interaction.reply({ content: 'Queue channel is not configured yet.', ephemeral: true });
    }
    const qEmbed = new EmbedBuilder()
      .setColor(VOUCH_CONFIG.embedColor)
      .setThumbnail(targetUser.displayAvatarURL({ extension: 'png', size: 256 }))
      .setDescription(
        \`-# ⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀ *\${VOUCH_CONFIG.orderLabel} \${orderItem}*\\n\` +
        \`-# ⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀ \${VOUCH_CONFIG.reasonPrefix}*\${note}*\`
      );
    await qChannel.send({ content: \`> -# <@\${targetUser.id}> · queued\`, embeds: [qEmbed] });
    return interaction.reply({ content: 'Added to queue channel!', ephemeral: true });
  }

  if (interaction.commandName !== 'vouch') return;

  const targetUser = interaction.options.getUser('user', true);
  const orderItem = interaction.options.getString('order', true);
  const reason = interaction.options.getString('reason', true);
  const proofs = [
    interaction.options.getAttachment('proof'),
    interaction.options.getAttachment('proof2'),
    interaction.options.getAttachment('proof3'),
  ].filter(Boolean);

  const channel = await client.channels.fetch(VOUCH_CONFIG.channelId);
  if (!channel || !channel.isTextBased()) {
    return interaction.reply({ content: 'Vouch channel is not configured yet.', ephemeral: true });
  }

  const content = [
    VOUCH_CONFIG.headerTemplate.replaceAll('{heart}', VOUCH_CONFIG.heartEmoji),
    VOUCH_CONFIG.mentionTemplate
      .replaceAll('{heart}', VOUCH_CONFIG.heartEmoji)
      .replaceAll('{user}', \`<@\${targetUser.id}>\`),
  ].join('\\n');

  const files = [];
  const embeds = [];

  const mainEmbed = new EmbedBuilder()
    .setColor(VOUCH_CONFIG.embedColor)
    .setDescription(
      \`-# ⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀ *\${VOUCH_CONFIG.orderLabel} \${orderItem}*\\n\` +
      \`-# ⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀ \${VOUCH_CONFIG.reasonPrefix}*\${reason}*\`
    );

  // Always use the vouched user's profile picture unless a custom override URL is set
  const thumbUrl = VOUCH_CONFIG.thumbnailUrl || targetUser.displayAvatarURL({ extension: 'png', size: 256 });
  mainEmbed.setThumbnail(thumbUrl);

  if (VOUCH_CONFIG.footerText) {
    mainEmbed.setFooter({ text: VOUCH_CONFIG.footerText });
  }

  if (proofs[0]) {
    mainEmbed.setImage(proofs[0].url);
  }
  embeds.push(mainEmbed);

  for (let i = 1; i < proofs.length; i++) {
    embeds.push(new EmbedBuilder().setColor(VOUCH_CONFIG.embedColor).setImage(proofs[i].url));
  }

  if (VOUCH_CONFIG.laceAsset) {
    files.push(
      new AttachmentBuilder(path.resolve('./assets', VOUCH_CONFIG.laceAsset), {
        name: 'lace_divider.png',
      })
    );
    if (proofs.length === 0) {
      mainEmbed.setImage('attachment://lace_divider.png');
    } else {
      embeds.push(
        new EmbedBuilder().setColor(VOUCH_CONFIG.embedColor).setImage('attachment://lace_divider.png')
      );
    }
  }

  await channel.send({ content, embeds, files });
  await interaction.reply({ content: 'Vouch posted with #ffffff cute embed!', ephemeral: true });
});

client.login(process.env.DISCORD_TOKEN);
`;
}

export function generateEmbedJsonPayload(config: BotConfig, opts: GeneratedCodeOptions): string {
  const heart = config.customHeartEmoji;
  const userTag = `<@${opts.sampleUserId || '123456789012345678'}>`;
  const content = [
    config.headerTemplate.replaceAll('{heart}', heart).replaceAll('{user}', userTag),
    config.mentionTemplate.replaceAll('{heart}', heart).replaceAll('{user}', userTag),
  ].join('\n');

  const embed: Record<string, unknown> = {
    color: 16777215,
    description: `-# ⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀ *${config.orderLabel} ${opts.sampleOrder}*\n-# ⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀ ${config.reasonPrefix}*${opts.sampleReason}*`,
  };

  if (config.thumbnailUrl.startsWith('https://')) {
    embed.thumbnail = { url: config.thumbnailUrl };
  }

  const imageUrl = opts.sampleProofUrl.startsWith('https://')
    ? opts.sampleProofUrl
    : getLaceImage(config.laceStyle) || undefined;

  if (imageUrl) {
    embed.image = { url: imageUrl };
  }

  if (config.footerText.trim()) {
    embed.footer = { text: config.footerText.trim() };
  }

  return JSON.stringify(
    {
      username: config.botName || 'maizo',
      content,
      embeds: [embed],
    },
    null,
    2
  );
}

export function generateDiscohookConfig(config: BotConfig, opts: GeneratedCodeOptions): string {
  const basePayload = JSON.parse(generateEmbedJsonPayload(config, opts));
  return JSON.stringify(
    {
      backups: [
        {
          name: `${config.botName} — cute #ffffff vouch`,
          messages: [{ data: basePayload }],
        },
      ],
    },
    null,
    2
  );
}

export function generateBotEnvExample(config: BotConfig): string {
  const vouchChannelId = config.channelId || DEFAULT_VOUCH_CHANNEL_ID;
  return `# ${config.botName} — Discord Vouch & Queue Bot Environment Example
# 1. Copy this file to .env in the same folder as vouch-bot.mjs
# 2. Never commit .env or share your real bot token publicly

# Required: Discord Developer Portal -> Your App -> Bot -> Reset Token
DISCORD_TOKEN="YOUR_DISCORD_BOT_TOKEN"

# Optional: Your bot Application ID
DISCORD_CLIENT_ID="YOUR_DISCORD_CLIENT_ID"

# Your Discord server & channel IDs (pre-filled from your links)
DISCORD_GUILD_ID="${DEFAULT_GUILD_ID}"
VOUCH_CHANNEL_ID="${vouchChannelId}"
QUEUE_CHANNEL_ID="${DEFAULT_QUEUE_CHANNEL_ID}"

# Optional: Webhook URLs if sending via webhooks
DISCORD_WEBHOOK_URL=""
QUEUE_WEBHOOK_URL=""
`;
}
