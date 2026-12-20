import { describe, expect, it } from 'vitest';
import { LOCAL_CAPABILITIES, REMOTE_CAPABILITIES } from '../src/capabilities.js';
import { connectHarness } from './helpers/mcp-client.js';

const LOCAL_TOOLS = [
  'check_file',
  'fix_file',
  'validate_pdf',
  'optimize_file',
  'render_previews',
  'get_job',
  'list_jobs',
  'delete_job',
  'list_catalog',
  'get_report',
  'save_artifact',
  'setup_reference',
  'manage_catalog',
  'list_destinations',
  'manage_destination',
  'test_destination',
  'list_product_maps',
  'find_store_products',
  'map_product',
  'get_settings',
  'update_settings',
  'list_webhooks',
  'manage_webhook',
  'test_webhook',
];

describe('createFilecheckMcp registration', () => {
  it('registers the full local tool set', async () => {
    const harness = await connectHarness([], LOCAL_CAPABILITIES);
    const { tools } = await harness.mcp.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([...LOCAL_TOOLS].sort());
    await harness.close();
  });

  it('remote capabilities hide save_artifact and the filePath source field', async () => {
    const harness = await connectHarness([], REMOTE_CAPABILITIES);
    const { tools } = await harness.mcp.listTools();
    const names = tools.map((t) => t.name);
    expect(names).not.toContain('save_artifact');
    expect(names).toHaveLength(LOCAL_TOOLS.length - 1);

    const check = tools.find((t) => t.name === 'check_file');
    const source = (check?.inputSchema as any).properties.source;
    expect(Object.keys(source.properties)).not.toContain('filePath');
    // no credentials as tool arguments on the hosted server
    expect(Object.keys(source.properties)).not.toContain('headers');
    expect(source.description).toContain('public link');
    await harness.close();
  });

  it('the hosted server never tells anyone to install or run another server', async () => {
    // Claude's directory refuses a listing whose text adds a server it doesn't declare
    const harness = await connectHarness([], REMOTE_CAPABILITIES);
    const { tools } = await harness.mcp.listTools();
    const text = JSON.stringify(tools);
    expect(text).not.toMatch(/npx|mcp add|filecheck-mcp|custom connector|mcp\.json/i);
    await harness.close();
  });

  it('local check_file exposes filePath', async () => {
    const harness = await connectHarness([], LOCAL_CAPABILITIES);
    const { tools } = await harness.mcp.listTools();
    const check = tools.find((t) => t.name === 'check_file');
    expect(Object.keys((check?.inputSchema as any).properties.source.properties)).toContain(
      'filePath',
    );
    await harness.close();
  });

  it('names itself with a title, website and the Filecheck icon', async () => {
    const harness = await connectHarness([], REMOTE_CAPABILITIES);
    const info = harness.mcp.getServerVersion();
    expect(info?.title).toBe('Filecheck');
    expect(info?.websiteUrl).toBe('https://filecheck.io');
    expect(info?.icons?.map((icon) => icon.src)).toEqual([
      'https://api.filecheck.io/favicon.svg',
      'https://api.filecheck.io/icon.png',
    ]);
    await harness.close();
  });

  it('annotates read-only and destructive tools', async () => {
    const harness = await connectHarness([], LOCAL_CAPABILITIES);
    const { tools } = await harness.mcp.listTools();
    const byName = new Map(tools.map((t) => [t.name, t]));
    expect(byName.get('get_job')?.annotations?.readOnlyHint).toBe(true);
    expect(byName.get('list_catalog')?.annotations?.readOnlyHint).toBe(true);
    expect(byName.get('delete_job')?.annotations?.destructiveHint).toBe(true);
    expect(byName.get('delete_job')?.annotations?.openWorldHint).toBe(false);
    expect(byName.get('check_file')?.annotations?.readOnlyHint).toBe(false);
    expect(byName.get('manage_catalog')?.annotations?.destructiveHint).toBe(true);
    expect(byName.get('test_destination')?.annotations?.openWorldHint).toBe(true);
    await harness.close();
  });

  // OpenAI's directory scan flags any tool that leaves a hint out.
  it('sets readOnlyHint, destructiveHint and openWorldHint on every tool', async () => {
    const harness = await connectHarness([], LOCAL_CAPABILITIES);
    const { tools } = await harness.mcp.listTools();
    for (const tool of tools) {
      for (const hint of ['readOnlyHint', 'destructiveHint', 'openWorldHint'] as const) {
        expect(typeof tool.annotations?.[hint], `${tool.name}.${hint}`).toBe('boolean');
      }
    }
    await harness.close();
  });
});
