import React, { useState, useEffect, useMemo, useRef } from 'react';
import Form, { getDefaultRegistry } from '@rjsf/core';
import validator from '@rjsf/validator-ajv8';
import type { FieldProps } from '@rjsf/utils';
import * as toml from '@iarna/toml';
import { Download, Upload, RefreshCw, AlertCircle } from 'lucide-react';

function deriveSchemaOptionTitle(option: any, index: number) {
  if (typeof option?.title === 'string' && option.title.trim()) {
    return option.title;
  }

  if (Array.isArray(option?.enum) && option.enum.length > 0) {
    if (option.enum.length === 1) {
      return String(option.enum[0]);
    }

    const values = option.enum.map((value: unknown) => String(value));
    if (values.length <= 3) {
      return values.join(', ');
    }

    return `${values.slice(0, 3).join(', ')}, …`;
  }

  if (option && 'const' in option) {
    return String(option.const);
  }

  if (option?.type === 'object' && option.properties && typeof option.properties === 'object') {
    const propertyNames = Object.keys(option.properties);
    if (propertyNames.length > 0) {
      return propertyNames.join(', ');
    }
  }

  if (typeof option?.$ref === 'string') {
    const refName = option.$ref.split('/').pop();
    if (refName) {
      return refName;
    }
  }

  if (option?.type === 'array') {
    const itemType =
      typeof option.items?.type === 'string'
        ? option.items.type
        : Array.isArray(option.items?.enum) && option.items.enum.length > 0
          ? 'enum'
          : undefined;
    return itemType ? `${itemType}[]` : 'array';
  }

  if (typeof option?.type === 'string') {
    return option.type;
  }

  return `Option ${index + 1}`;
}

function resolvePointer(rootSchema: any, ref: string) {
  if (!ref.startsWith('#/')) {
    return undefined;
  }

  return ref
    .slice(2)
    .split('/')
    .reduce((current, segment) => current?.[segment], rootSchema);
}

function resolveDisplaySchema(schema: any, rootSchema: any): any {
  if (!schema || typeof schema !== 'object') {
    return schema;
  }

  let resolved = schema;

  if (typeof resolved.$ref === 'string') {
    const dereferenced = resolvePointer(rootSchema, resolved.$ref);
    if (dereferenced && typeof dereferenced === 'object') {
      const { $ref: _ref, ...localRest } = resolved;
      resolved = {
        ...resolveDisplaySchema(dereferenced, rootSchema),
        ...localRest,
      };
    }
  }

  if (Array.isArray(resolved.allOf) && resolved.allOf.length > 0) {
    const merged = resolved.allOf.reduce((acc: any, entry: any) => {
      const next = resolveDisplaySchema(entry, rootSchema);
      return next && typeof next === 'object' ? { ...acc, ...next } : acc;
    }, {});

    const { allOf: _allOf, ...rest } = resolved;
    resolved = {
      ...merged,
      ...rest,
    };
  }

  return resolved;
}

function extractStringEnumSuggestions(schema: any): string[] {
  if (!schema || typeof schema !== 'object') {
    return [];
  }

  if (Array.isArray(schema.enum)) {
    return schema.enum.map((value: unknown) => String(value));
  }

  if (Array.isArray(schema.oneOf)) {
    return schema.oneOf.flatMap((option: any) => extractStringEnumSuggestions(option));
  }

  if (Array.isArray(schema.anyOf)) {
    return schema.anyOf.flatMap((option: any) => extractStringEnumSuggestions(option));
  }

  return [];
}

function FileOpenerField(props: FieldProps) {
  const {
    fieldPathId,
    formData,
    onChange,
    onBlur,
    onFocus,
    disabled,
    readonly,
    autofocus,
    registry,
    schema,
  } = props;

  const inputId = fieldPathId.$id;
  const displaySchema = resolveDisplaySchema(schema, registry.rootSchema);
  const suggestions = Array.from(new Set(extractStringEnumSuggestions(displaySchema)));

  return (
    <div className="space-y-2">
      <input
        id={inputId}
        type="text"
        value={typeof formData === 'string' ? formData : ''}
        disabled={disabled || readonly}
        autoFocus={autofocus}
        placeholder={suggestions[0] ?? ''}
        onChange={(event) => {
          const nextValue = event.currentTarget.value.trim();
          onChange(nextValue ? nextValue : undefined, [], undefined, inputId);
        }}
        onBlur={(event) => {
          onBlur(inputId, event.currentTarget.value);
        }}
        onFocus={(event) => {
          onFocus(inputId, event.currentTarget.value);
        }}
        className="w-full px-3 py-2 border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white text-zinc-900"
      />
      {suggestions.length > 0 && (
        <p className="text-xs text-zinc-500">Suggestions: {suggestions.join(', ')}</p>
      )}
    </div>
  );
}

const DefaultOneOfField = getDefaultRegistry().fields.OneOfField;

function CompatOneOfField(props: FieldProps) {
  if (props.name === 'file_opener') {
    return <FileOpenerField {...props} />;
  }

  return <DefaultOneOfField {...props} />;
}

function buildCompatUiSchema(schema: any, rootSchema: any): any {
  const resolvedSchema = resolveDisplaySchema(schema, rootSchema);
  if (!resolvedSchema || typeof resolvedSchema !== 'object') {
    return undefined;
  }

  const uiSchema: Record<string, any> = {};

  if (resolvedSchema.properties && typeof resolvedSchema.properties === 'object') {
    for (const [key, childSchema] of Object.entries(resolvedSchema.properties)) {
      const childUiSchema = buildCompatUiSchema(childSchema, rootSchema);
      if (childUiSchema && Object.keys(childUiSchema).length > 0) {
        uiSchema[key] = childUiSchema;
      }
    }
  }

  if (resolvedSchema.items) {
    const itemsUiSchema = buildCompatUiSchema(resolvedSchema.items, rootSchema);
    if (itemsUiSchema && Object.keys(itemsUiSchema).length > 0) {
      uiSchema.items = itemsUiSchema;
    }
  }

  for (const combinator of ['oneOf', 'anyOf'] as const) {
    if (Array.isArray(resolvedSchema[combinator])) {
      uiSchema[combinator] = resolvedSchema[combinator].map((option: any, index: number) => {
        const optionUiSchema = buildCompatUiSchema(option, rootSchema) ?? {};
        return {
          ...optionUiSchema,
          'ui:title': deriveSchemaOptionTitle(option, index),
        };
      });
    }
  }

  return uiSchema;
}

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

  const handleLoadSchema = (e: React.FormEvent) => {
    e.preventDefault();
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
      const a = document.createElement('a');
      a.href = url;
      a.download = 'config.toml';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(`Failed to export TOML: ${err.message}`);
    }
  };

  const handleImportToml = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = toml.parse(content);
        setFormData(parsed);
        setError(null);
      } catch (err: any) {
        setError(`Failed to parse TOML: ${err.message}`);
      }
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 p-8 font-sans">
      <div className="max-w-4xl mx-auto space-y-8">
        <header className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">TOML Config Editor</h1>
          <p className="text-zinc-500">Generate a form from a JSON Schema to edit TOML files.</p>
        </header>

        <section className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-200 space-y-4">
          <form onSubmit={handleLoadSchema} className="flex gap-4">
            <div className="flex-1 space-y-1">
              <label htmlFor="schemaUrl" className="text-sm font-medium text-zinc-700">JSON Schema URL</label>
              <input
                id="schemaUrl"
                type="url"
                value={schemaUrl}
                onChange={(e) => setSchemaUrl(e.target.value)}
                className="w-full px-3 py-2 border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="https://example.com/schema.json"
                required
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 bg-zinc-900 text-white rounded-lg hover:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2 disabled:opacity-50 flex items-center gap-2"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : 'Load Schema'}
              </button>
            </div>
          </form>

          {error && (
            <div className="p-4 bg-red-50 text-red-700 rounded-lg flex items-start gap-3 border border-red-100">
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <p className="text-sm">{error}</p>
            </div>
          )}
        </section>

        {schema && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <section className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-zinc-200">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-medium">Configuration Form</h2>
                <div className="flex gap-3">
                  <input
                    type="file"
                    accept=".toml"
                    ref={fileInputRef}
                    onChange={handleImportToml}
                    className="hidden"
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 text-sm bg-zinc-100 text-zinc-700 rounded-md hover:bg-zinc-200 flex items-center gap-2 border border-zinc-300"
                  >
                    <Upload className="w-4 h-4" />
                    Import TOML
                  </button>
                  <button
                    onClick={handleExportToml}
                    className="px-3 py-1.5 text-sm bg-indigo-600 text-white rounded-md hover:bg-indigo-700 flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    Export TOML
                  </button>
                </div>
              </div>
              
              <div className="prose prose-zinc max-w-none">
                <Form
                  schema={schema}
                  uiSchema={uiSchema}
                  validator={validator}
                  formData={formData}
                  onChange={handleFormChange}
                  className="rjsf-form"
                  fields={{ FileOpenerField, OneOfField: CompatOneOfField }}
                >
                  <div className="hidden" />
                </Form>
              </div>
            </section>

            <section className="bg-zinc-900 text-zinc-300 p-6 rounded-2xl shadow-sm border border-zinc-800 flex flex-col h-[600px]">
              <h2 className="text-xl font-medium text-white mb-4">TOML Preview</h2>
              <div className="flex-1 overflow-auto bg-black/50 rounded-lg p-4 font-mono text-sm">
                <pre className="whitespace-pre-wrap break-all">
                  {Object.keys(formData).length > 0 
                    ? (() => {
                        try {
                          return toml.stringify(formData);
                        } catch (e) {
                          return '# Error generating TOML preview';
                        }
                      })()
                    : '# No data yet'}
                </pre>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
