import React, { useState } from 'react';
import { getDefaultRegistry } from '@rjsf/core';
import {
  ADDITIONAL_PROPERTY_FLAG,
  ariaDescribedByIds,
  buttonId,
  canExpand,
  descriptionId,
  enumOptionsIndexForValue,
  enumOptionsValueForIndex,
  getTemplate,
  getUiOptions,
  labelValue,
  schemaRequiresTrueValue,
  titleId,
  type ArrayFieldItemButtonsTemplateProps,
  type ArrayFieldItemTemplateProps,
  type ArrayFieldTemplateProps,
  type FieldProps,
  type IconButtonProps,
  type ObjectFieldTemplateProps,
  type SubmitButtonProps,
  type WidgetProps,
  type WrapIfAdditionalTemplateProps,
  type RJSFSchema,
  TranslatableString,
  getSubmitButtonOptions,
} from '@rjsf/utils';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Copy,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

const DefaultOneOfField = getDefaultRegistry().fields.OneOfField;
const EMPTY_SELECT_VALUE = '__empty__';

export function deriveSchemaOptionTitle(option: any, index: number) {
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

export function resolveDisplaySchema(schema: any, rootSchema: any): any {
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

function getPrimitiveArrayItemSchema(schema: any, rootSchema: any) {
  const itemSchema = resolveDisplaySchema(schema?.items, rootSchema);
  if (!itemSchema || typeof itemSchema !== 'object') {
    return undefined;
  }

  if (Array.isArray(itemSchema.enum) && itemSchema.enum.length > 0) {
    return itemSchema;
  }

  if (['string', 'number', 'integer'].includes(itemSchema.type)) {
    return itemSchema;
  }

  return undefined;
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
      <Input
        id={inputId}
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
      />
      {suggestions.length > 0 && (
        <p className="text-xs text-muted-foreground">Suggestions: {suggestions.join(', ')}</p>
      )}
    </div>
  );
}

function CompatOneOfField(props: FieldProps) {
  if (props.name === 'file_opener') {
    return <FileOpenerField {...props} />;
  }

  return <DefaultOneOfField {...props} />;
}

function ShadcnIconButton({
  icon,
  className,
  variant = 'outline',
  size = 'icon',
  ...props
}: IconButtonProps & {
  variant?: React.ComponentProps<typeof Button>['variant'];
  size?: React.ComponentProps<typeof Button>['size'];
}) {
  return (
    <Button variant={variant} size={size} className={className} {...props}>
      {icon}
    </Button>
  );
}

function AddButtonTemplate({ className, onClick, disabled }: IconButtonProps) {
  return (
    <Button variant="outline" size="sm" className={cn('justify-start', className)} onClick={onClick} disabled={disabled}>
      <Plus className="size-4" />
      Add
    </Button>
  );
}

function CopyButtonTemplate(props: IconButtonProps) {
  return <ShadcnIconButton {...props} icon={<Copy className="size-4" />} title="Copy" />;
}

function MoveUpButtonTemplate(props: IconButtonProps) {
  return <ShadcnIconButton {...props} icon={<ArrowUp className="size-4" />} title="Move up" />;
}

function MoveDownButtonTemplate(props: IconButtonProps) {
  return <ShadcnIconButton {...props} icon={<ArrowDown className="size-4" />} title="Move down" />;
}

function RemoveButtonTemplate(props: IconButtonProps) {
  return (
    <ShadcnIconButton
      {...props}
      variant="destructive"
      icon={<Trash2 className="size-4" />}
      title="Remove"
    />
  );
}

function ClearButtonTemplate(props: IconButtonProps) {
  return <ShadcnIconButton {...props} icon={<X className="size-4" />} title="Clear" />;
}

function SubmitButtonTemplate({ uiSchema }: SubmitButtonProps) {
  const { submitText, norender, props: submitButtonProps = {} } = getSubmitButtonOptions(uiSchema);
  if (norender) {
    return null;
  }

  return (
    <Button type="submit" {...submitButtonProps}>
      {submitText}
    </Button>
  );
}

function ArrayFieldItemButtonsTemplate(props: ArrayFieldItemButtonsTemplateProps) {
  const {
    disabled,
    hasCopy,
    hasMoveDown,
    hasMoveUp,
    hasRemove,
    fieldPathId,
    onCopyItem,
    onRemoveItem,
    onMoveDownItem,
    onMoveUpItem,
    readonly,
    registry,
    uiSchema,
  } = props;
  const { CopyButton, MoveDownButton, MoveUpButton, RemoveButton } = registry.templates.ButtonTemplates;

  return (
    <div className="flex items-center gap-2">
      {(hasMoveUp || hasMoveDown) && (
        <MoveUpButton
          id={buttonId(fieldPathId, 'moveUp')}
          disabled={disabled || readonly || !hasMoveUp}
          onClick={onMoveUpItem}
          uiSchema={uiSchema}
          registry={registry}
        />
      )}
      {(hasMoveUp || hasMoveDown) && (
        <MoveDownButton
          id={buttonId(fieldPathId, 'moveDown')}
          disabled={disabled || readonly || !hasMoveDown}
          onClick={onMoveDownItem}
          uiSchema={uiSchema}
          registry={registry}
        />
      )}
      {hasCopy && (
        <CopyButton
          id={buttonId(fieldPathId, 'copy')}
          disabled={disabled || readonly}
          onClick={onCopyItem}
          uiSchema={uiSchema}
          registry={registry}
        />
      )}
      {hasRemove && (
        <RemoveButton
          id={buttonId(fieldPathId, 'remove')}
          disabled={disabled || readonly}
          onClick={onRemoveItem}
          uiSchema={uiSchema}
          registry={registry}
        />
      )}
    </div>
  );
}

function ArrayFieldItemTemplate(props: ArrayFieldItemTemplateProps) {
  const { children, buttonsProps, hasToolbar, className } = props;

  return (
    <div className={cn('mb-4 flex items-start gap-3 rounded-lg border border-border bg-card p-3', className)}>
      <div className="min-w-0 flex-1">{children}</div>
      {hasToolbar && <ArrayFieldItemButtonsTemplate {...buttonsProps} />}
    </div>
  );
}

function ArrayFieldTemplate(props: ArrayFieldTemplateProps) {
  const {
    canAdd,
    className,
    disabled,
    fieldPathId,
    uiSchema,
    items,
    optionalDataControl,
    onAddClick,
    readonly,
    registry,
    required,
    schema,
    title,
  } = props;
  const uiOptions = getUiOptions(uiSchema);
  const [pendingArrayValue, setPendingArrayValue] = useState('');
  const ArrayFieldDescriptionTemplate = getTemplate('ArrayFieldDescriptionTemplate', registry, uiOptions);
  const ArrayFieldTitleTemplate = getTemplate('ArrayFieldTitleTemplate', registry, uiOptions);
  const showOptionalDataControlInTitle = !readonly && !disabled;
  const primitiveItemSchema = getPrimitiveArrayItemSchema(schema, registry.rootSchema);
  const arraySuggestions = primitiveItemSchema ? extractStringEnumSuggestions(primitiveItemSchema) : [];
  const {
    ButtonTemplates: { AddButton },
  } = registry.templates;

  const handleAddClick = () => {
    const requestedValue = pendingArrayValue.trim();
    const container = typeof document !== 'undefined' ? document.getElementById(fieldPathId.$id) : null;
    const existingInputs = Array.from(
      container?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
        'input:not([id$="__add-value"]):not([id$="-key"]), textarea, select',
      ) ?? [],
    );

    onAddClick();

    if (requestedValue && primitiveItemSchema && container) {
      window.requestAnimationFrame(() => {
        const nextInputs = Array.from(
          container.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
            'input:not([id$="__add-value"]):not([id$="-key"]), textarea, select',
          ),
        );
        const target = nextInputs.find((input) => !existingInputs.includes(input)) ?? nextInputs.at(-1);
        if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
          target.focus();
          target.value = requestedValue;
          target.dispatchEvent(new Event('input', { bubbles: true }));
          target.dispatchEvent(new Event('change', { bubbles: true }));
          target.blur();
        }
      });
      setPendingArrayValue('');
    }
  };

  return (
    <fieldset className={cn('space-y-4', className)} id={fieldPathId.$id}>
      <ArrayFieldTitleTemplate
        fieldPathId={fieldPathId}
        title={uiOptions.title || title}
        required={required}
        schema={schema}
        uiSchema={uiSchema}
        registry={registry}
        optionalDataControl={showOptionalDataControlInTitle ? optionalDataControl : undefined}
      />
      <ArrayFieldDescriptionTemplate
        fieldPathId={fieldPathId}
        description={uiOptions.description || schema.description}
        schema={schema}
        uiSchema={uiSchema}
        registry={registry}
      />
      {!showOptionalDataControlInTitle ? optionalDataControl : undefined}
      <div className="space-y-3">{items}</div>
      {canAdd && (
        <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center">
          {primitiveItemSchema && (
            <Input
              id={`${fieldPathId.$id}__add-value`}
              value={pendingArrayValue}
              onChange={(event) => setPendingArrayValue(event.currentTarget.value)}
              placeholder={arraySuggestions[0] ?? 'Enter item value'}
              className="sm:max-w-xs"
            />
          )}
          <AddButton
            id={buttonId(fieldPathId, 'add')}
            onClick={handleAddClick}
            disabled={disabled || readonly}
            uiSchema={uiSchema}
            registry={registry}
          />
        </div>
      )}
    </fieldset>
  );
}

function ObjectFieldTemplate(props: ObjectFieldTemplateProps) {
  const {
    className,
    description,
    disabled,
    formData,
    fieldPathId,
    onAddProperty,
    optionalDataControl,
    properties,
    readonly,
    registry,
    required,
    schema,
    title,
    uiSchema,
  } = props;
  const [pendingKey, setPendingKey] = useState('');
  const options = getUiOptions(uiSchema);
  const TitleFieldTemplate = getTemplate('TitleFieldTemplate', registry, options);
  const DescriptionFieldTemplate = getTemplate('DescriptionFieldTemplate', registry, options);
  const isPureUnionSchema = (schema.oneOf || schema.anyOf) && !schema.properties && properties.length === 0;
  const supportsNamedAdd = Boolean(schema.additionalProperties || schema.patternProperties);
  const {
    ButtonTemplates: { AddButton },
  } = registry.templates;

  if (isPureUnionSchema) {
    return null;
  }

  const showOptionalDataControlInTitle = !readonly && !disabled;

  const handleAddProperty = () => {
    const container = typeof document !== 'undefined' ? document.getElementById(fieldPathId.$id) : null;
    const existingInputs = Array.from(container?.querySelectorAll<HTMLInputElement>('input[id$="-key"]') ?? []);
    const requestedKey = pendingKey.trim();

    onAddProperty();

    if (requestedKey && container) {
      window.requestAnimationFrame(() => {
        const nextInputs = Array.from(container.querySelectorAll<HTMLInputElement>('input[id$="-key"]'));
        const target = nextInputs.find((input) => !existingInputs.includes(input)) ?? nextInputs.at(-1);
        if (target) {
          target.focus();
          target.value = requestedKey;
          target.blur();
        }
      });
      setPendingKey('');
    }
  };

  return (
    <fieldset className={cn('space-y-4', className)} id={fieldPathId.$id}>
      {title && (
        <TitleFieldTemplate
          id={titleId(fieldPathId)}
          title={title}
          required={required}
          schema={schema}
          uiSchema={uiSchema}
          registry={registry}
          optionalDataControl={showOptionalDataControlInTitle ? optionalDataControl : undefined}
        />
      )}
      {description && (
        <DescriptionFieldTemplate
          id={descriptionId(fieldPathId)}
          description={description}
          schema={schema}
          uiSchema={uiSchema}
          registry={registry}
        />
      )}
      {!showOptionalDataControlInTitle ? optionalDataControl : undefined}
      {properties.map((prop) => prop.content)}
      {canExpand(schema, uiSchema, formData) && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {supportsNamedAdd && (
            <Input
              value={pendingKey}
              onChange={(event) => setPendingKey(event.currentTarget.value)}
              placeholder="Enter property key"
              className="sm:max-w-xs"
            />
          )}
          <AddButton
            id={buttonId(fieldPathId, 'add')}
            onClick={handleAddProperty}
            disabled={disabled || readonly}
            uiSchema={uiSchema}
            registry={registry}
          />
        </div>
      )}
    </fieldset>
  );
}

function WrapIfAdditionalTemplate(props: WrapIfAdditionalTemplateProps) {
  const {
    id,
    classNames,
    style,
    disabled,
    displayLabel,
    label,
    onKeyRenameBlur,
    onRemoveProperty,
    rawDescription,
    readonly,
    required,
    schema,
    children,
    uiSchema,
    registry,
  } = props;
  const additional = ADDITIONAL_PROPERTY_FLAG in schema;
  const { RemoveButton } = registry.templates.ButtonTemplates;

  if (!additional) {
    return (
      <div className={classNames} style={style}>
        {children}
      </div>
    );
  }

  return (
    <div className={cn('space-y-3', classNames)} style={style}>
      <div className="grid gap-3 md:grid-cols-[minmax(180px,240px)_minmax(0,1fr)_auto] md:items-start">
        <div className="space-y-1">
          {displayLabel && <label htmlFor={`${id}-key`} className="block text-sm font-medium text-foreground">{label}</label>}
          {rawDescription && <p className="text-xs text-muted-foreground">{rawDescription}</p>}
          <Input id={`${id}-key`} defaultValue={label} onBlur={onKeyRenameBlur} aria-required={required} />
        </div>
        <div>{children}</div>
        <div className="flex items-start pt-0 md:pt-6">
          <RemoveButton
            id={buttonId(id, 'remove')}
            disabled={disabled || readonly}
            onClick={onRemoveProperty}
            uiSchema={uiSchema}
            registry={registry}
          />
        </div>
      </div>
    </div>
  );
}

function SelectWidget(props: WidgetProps) {
  const {
    schema,
    id,
    options,
    value,
    required,
    disabled,
    readonly,
    multiple = false,
    onChange,
    placeholder,
  } = props;
  const { enumOptions = [], enumDisabled, emptyValue: optEmptyVal } = options;

  if (multiple) {
    const selectedIndexes = enumOptionsIndexForValue(value, enumOptions, true);
    return (
      <select
        id={id}
        multiple
        className="flex min-h-24 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
        value={Array.isArray(selectedIndexes) ? selectedIndexes : []}
        disabled={disabled || readonly}
        onChange={(event) => {
          const newValue = Array.from(event.currentTarget.options as HTMLCollectionOf<HTMLOptionElement>)
            .filter((option) => option.selected)
            .map((option) => option.value);
          onChange(enumOptionsValueForIndex(newValue, enumOptions, optEmptyVal));
        }}
      >
        {enumOptions.map(({ value, label }, index) => (
          <option key={index} value={String(index)} disabled={Boolean(enumDisabled?.includes(value))}>
            {label}
          </option>
        ))}
      </select>
    );
  }

  const selectedIndex = enumOptionsIndexForValue(value, enumOptions, false);
  const selectedValue = typeof selectedIndex === 'undefined' ? EMPTY_SELECT_VALUE : String(selectedIndex);

  return (
    <Select
      value={selectedValue}
      disabled={disabled || readonly}
      onValueChange={(nextValue) => {
        if (nextValue === EMPTY_SELECT_VALUE) {
          onChange(optEmptyVal);
          return;
        }

        onChange(enumOptionsValueForIndex(nextValue, enumOptions, optEmptyVal));
      }}
    >
      <SelectTrigger id={id} className="w-full" aria-required={required}>
        <SelectValue placeholder={placeholder || 'Select an option'} />
      </SelectTrigger>
      <SelectContent>
        {!required && schema.default === undefined && (
          <SelectItem value={EMPTY_SELECT_VALUE}>{placeholder || 'None'}</SelectItem>
        )}
        {enumOptions.map(({ value, label }, index) => (
          <SelectItem key={index} value={String(index)} disabled={Boolean(enumDisabled?.includes(value))}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function CheckboxWidget(props: WidgetProps) {
  const {
    schema,
    uiSchema,
    options,
    id,
    value,
    disabled,
    readonly,
    label,
    hideLabel,
    autofocus = false,
    onBlur,
    onFocus,
    onChange,
    registry,
    htmlName,
  } = props;
  const DescriptionFieldTemplate = getTemplate('DescriptionFieldTemplate', registry, options);
  const required = schemaRequiresTrueValue(schema as RJSFSchema);
  const uiOptions = getUiOptions(uiSchema);
  const isCheckboxWidget = uiOptions.widget === 'checkbox';
  const description = isCheckboxWidget ? undefined : (options.description ?? schema.description);

  return (
    <div className="space-y-2">
      {!hideLabel && description && (
        <DescriptionFieldTemplate
          id={descriptionId(id)}
          description={description}
          schema={schema}
          uiSchema={uiSchema}
          registry={registry}
        />
      )}
      <label
        htmlFor={id}
        className={cn(
          'rjsf-checkbox-label flex items-center gap-3 rounded-md py-1',
          disabled || readonly ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
        )}
      >
        <Checkbox
          id={id}
          name={htmlName || id}
          checked={Boolean(value)}
          required={required}
          disabled={disabled || readonly}
          autoFocus={autofocus}
          aria-describedby={ariaDescribedByIds(id)}
          onCheckedChange={(checked) => onChange(Boolean(checked))}
          onBlur={() => onBlur(id, Boolean(value))}
          onFocus={() => onFocus(id, Boolean(value))}
          className="mt-0.5"
        />
        {labelValue(<span className="text-sm leading-5 text-foreground">{label}</span>, hideLabel)}
      </label>
    </div>
  );
}

export function buildCompatUiSchema(schema: any, rootSchema: any): any {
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

export const rjsfFields = {
  FileOpenerField,
  OneOfField: CompatOneOfField,
};

export const rjsfWidgets = {
  CheckboxWidget,
  SelectWidget,
};

export const rjsfTemplates = {
  ArrayFieldTemplate,
  ArrayFieldItemTemplate,
  ArrayFieldItemButtonsTemplate,
  ObjectFieldTemplate,
  WrapIfAdditionalTemplate,
  ButtonTemplates: {
    SubmitButton: SubmitButtonTemplate,
    AddButton: AddButtonTemplate,
    CopyButton: CopyButtonTemplate,
    MoveDownButton: MoveDownButtonTemplate,
    MoveUpButton: MoveUpButtonTemplate,
    RemoveButton: RemoveButtonTemplate,
    ClearButton: ClearButtonTemplate,
  },
};

export const shellIcons = {
  AlertCircle,
  Download: ArrowDown,
  RefreshCw,
  Upload: ArrowUp,
};
