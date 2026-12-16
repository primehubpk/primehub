// Cloudflare replacement for the Node/gRPC Firestore Admin SDK.
// Cloudflare Workers cannot execute protobufjs runtime code generation.

function unavailable(api) {
  return () => {
    throw new Error(
      `Firebase Admin Firestore is unavailable in Cloudflare Workers (${api}); use the Supabase data path.`,
    );
  };
}

function unsupportedNamespace(name) {
  return new Proxy(Object.create(null), {
    get(_target, property) {
      return unavailable(`${name}.${String(property)}`);
    },
  });
}

export const FieldValue = unsupportedNamespace('FieldValue');
export const FieldPath = unsupportedNamespace('FieldPath');
export const Timestamp = unsupportedNamespace('Timestamp');
export const Filter = unsupportedNamespace('Filter');
export const AggregateField = unsupportedNamespace('AggregateField');
export const VectorValue = unsupportedNamespace('VectorValue');

export function getFirestore() {
  throw new Error(
    'Firebase Admin Firestore is unavailable in Cloudflare Workers. Use the configured Supabase data path.',
  );
}
