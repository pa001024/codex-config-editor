import React, { useEffect, useMemo, useRef, useState } from 'react';
import Form from '@rjsf/core';
import validator from '@rjsf/validator-ajv8';
import * as toml from '@iarna/toml';
import { AlertCircle, Download, RefreshCw, Upload } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { buildCompatUiSchema, rjsfFields, rjsfTemplates, rjsfWidgets } from './rjsf-shadcn';

export default function App() {
  const [schemaUrl, setSchemaUrl] = useState('https://developers.openai.com/codex/config-schema.json');
  const [schema, setSchema] = useState<any>(null);
  const [formData, setFormData] = useState<any>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uiSchema = useMemo(() => buildCompatUiSchema(schema, schema), [schema]);

  const fetchSchema = async (url: string) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/proxy?url=${encodeURIComponent(url)}`);
      if (!response.ok) {
        throw new Error(`Failed to fetch schema: ${response.statusText}`);
      }

      const data = await response.json();
      setSchema(data);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch schema');
      setSchema(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSchema(schemaUrl);
  }, []);

  const handleLoadSchema = (event: React.FormEvent) => {
    event.preventDefault();
    fetchSchema(schemaUrl);
  };

  const handleFormChange = ({ formData }: any) => {
    setFormData(formData);
  };

  const handleExportToml = () => {
    try {
      const tomlString = toml.stringify(formData);
      const blob = new Blob([tomlString], { type: 'application/toml' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');

      anchor.href = url;
      anchor.download = 'config.toml';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(`Failed to export TOML: ${err.message}`);
    }
  };

  const handleImportToml = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      try {
        const content = loadEvent.target?.result as string;
        const parsed = toml.parse(content);
        setFormData(parsed);
        setError(null);
      } catch (err: any) {
        setError(`Failed to parse TOML: ${err.message}`);
      }

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="min-h-screen bg-background px-6 py-8 text-foreground">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">TOML Config Editor</h1>
          <p className="text-muted-foreground">
            Generate a form from a JSON Schema and edit TOML with saner controls.
          </p>
        </header>

        <Card>
          <CardHeader>
            <CardTitle>Schema Source</CardTitle>
            <CardDescription>Load a remote JSON schema through the local proxy endpoint.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLoadSchema} className="flex flex-col gap-3 md:flex-row md:items-end">
              <div className="min-w-0 flex-1 space-y-2">
                <label htmlFor="schemaUrl" className="text-sm font-medium">
                  JSON Schema URL
                </label>
                <Input
                  id="schemaUrl"
                  type="url"
                  value={schemaUrl}
                  onChange={(event) => setSchemaUrl(event.target.value)}
                  placeholder="https://example.com/schema.json"
                  required
                />
              </div>
              <Button type="submit" disabled={loading} className="md:min-w-36">
                {loading ? <RefreshCw className="animate-spin" /> : null}
                {loading ? 'Loading schema' : 'Load Schema'}
              </Button>
            </form>

            {error && (
              <div className="mt-4 flex items-start gap-3 rounded-lg border border-destructive/20 bg-destructive/10 px-4 py-3 text-destructive">
                <AlertCircle className="mt-0.5 size-5 shrink-0" />
                <p className="text-sm">{error}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {schema && (
          <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1.7fr)_minmax(320px,0.9fr)]">
            <Card>
              <CardHeader className="gap-3 md:flex md:flex-row md:items-start md:justify-between">
                <div className="space-y-1">
                  <CardTitle>Configuration Form</CardTitle>
                  <CardDescription>
                    Powered by `rjsf` with `shadcn` buttons, cards, and field affordances.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="file"
                    accept=".toml"
                    ref={fileInputRef}
                    onChange={handleImportToml}
                    className="hidden"
                  />
                  <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()}>
                    <Upload />
                    Import TOML
                  </Button>
                  <Button type="button" onClick={handleExportToml}>
                    <Download />
                    Export TOML
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="prose prose-zinc max-w-none">
                <Form
                  schema={schema}
                  uiSchema={uiSchema}
                  validator={validator}
                  formData={formData}
                  onChange={handleFormChange}
                  className="rjsf-form"
                  fields={rjsfFields}
                  widgets={rjsfWidgets}
                  templates={rjsfTemplates}
                >
                  <div className="hidden" />
                </Form>
              </CardContent>
            </Card>

            <Card className="h-fit xl:sticky xl:top-6">
              <CardHeader>
                <CardTitle>TOML Preview</CardTitle>
                <CardDescription>Live output from the current form state.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="max-h-[70vh] overflow-auto rounded-lg border border-zinc-800 bg-zinc-950 p-4 font-mono text-sm text-zinc-200">
                  <pre className="whitespace-pre-wrap break-all">
                    {Object.keys(formData).length > 0
                      ? (() => {
                          try {
                            return toml.stringify(formData);
                          } catch {
                            return '# Error generating TOML preview';
                          }
                        })()
                      : '# No data yet'}
                  </pre>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
