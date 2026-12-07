import { useMemo, useState } from 'react';
import QRCode from 'qrcode';
import './alexandre-pix.css';
import { Copy } from 'lucide-react';
import { isAlexandreBrand } from '@/imported/lib/brand';

function asQrImage(payload) {
    if (!payload) return null;
    const { modules } = QRCode.create(payload, { errorCorrectionLevel: 'M' });
    const margin = 4, width = modules.size + margin * 2;
    let path = '';
    for (let row = 0; row < modules.size; row++) {
        for (let col = 0; col < modules.size; col++) {
            if (modules.get(row, col)) path += `M${col + margin} ${row + margin}h1v1h-1z`;
        }
    }
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${width} ${width}' shape-rendering='crispEdges'><rect width='100%' height='100%' fill='white'/><path d='${path}' fill='black'/></svg>`;
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

export default function AlexandrePix({ brand, demoTheme, pix }) {
    const [copyStatus, setCopyStatus] = useState('');
    const pixCode = !demoTheme && isAlexandreBrand(brand) ? pix?.code : null;
    const qrPath = useMemo(() => asQrImage(pixCode), [pixCode]);
    if (!qrPath) return null;
    async function copyPix() {
        try {
            await navigator.clipboard.writeText(pixCode);
            setCopyStatus('copied');
        } catch {
            setCopyStatus('manual');
        }
    }
    return <details className="salon-pix">
        <summary>Pix do salão</summary>
        <div className="salon-pix-body">
            <img src={qrPath} alt="QR Code Pix do Alexandre Cabeleireiro, sem valor fixo" width={180} height={180} loading="lazy"/>
            <div>
                <p>Escaneie com o app do seu banco ou copie o código. Informe apenas o valor combinado com o salão e confira o beneficiário antes de pagar.</p>
                <p><strong>Chave Pix:</strong> <span>{pix.key}</span></p>
                <button type="button" onClick={copyPix}><Copy size={16} aria-hidden="true"/> Copiar Pix</button>
                {copyStatus === 'copied' && <p role="status">Código Pix copiado.</p>}
                {copyStatus === 'manual' && <label>Código Pix para copiar<textarea rows={3} value={pixCode} readOnly onFocus={event => event.currentTarget.select()}/></label>}
            </div>
        </div>
    </details>;
}
