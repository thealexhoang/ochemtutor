import { useEffect, useRef } from "react";
import { Kekule } from "kekule";
import "kekule/theme/default";
import { Components as KekuleComponents } from "kekule-react";

// React-wrapped Kekule editor (provided by kekule-react).
const { Composer } = KekuleComponents;

export function KekuleMechanismEditor({ initialSmiles, onChange }) {
  const composerRef = useRef(null);

  useEffect(() => {
    if (!initialSmiles) return;
    const comp = composerRef.current;
    const w = comp && comp.getWidget && comp.getWidget();
    if (!w) return;
    try {
      const mol = Kekule.IO.loadFormatData(
        initialSmiles,
        Kekule.IO.DataFormat && Kekule.IO.DataFormat.SMILES
          ? Kekule.IO.DataFormat.SMILES
          : undefined
      );
      w.setChemObj(mol);
    } catch {
      // ignore load errors
    }
  }, [initialSmiles]);

  const handleChange = (e) => {
    if (!onChange) return;
    try {
      const comp = e && e.reactComponent;
      const w = comp && comp.getWidget && comp.getWidget();
      const mol = w && w.getChemObj && w.getChemObj();
      if (!mol) {
        onChange(null);
        return;
      }
      const smiles = Kekule.IO.saveFormatData(mol, "smi");
      onChange(smiles || null);
    } catch {
      onChange(null);
    }
  };

  return (
    <div className="chemistry-kekule-editor">
      <Composer
        ref={composerRef}
        width={280}
        height={220}
        useToolbar={true}
        enableOperHistory={true}
        chemObj={null}
        autoSize="none"
        onChange={handleChange}
      />
    </div>
  );
}

