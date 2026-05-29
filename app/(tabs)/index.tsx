import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Image, ActivityIndicator, LogBox, ScrollView } from 'react-native';
import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-react-native';

import { Buffer } from 'buffer';
import * as jpeg from 'jpeg-js';

// 1. Apagamos temporalmente el LogBox para evitar el bug de la pantalla blanca
LogBox.ignoreAllLogs(true);

// 2. Aseguramos el polyfill de Buffer a nivel global
global.Buffer = global.Buffer || Buffer;

// 🗑️ ELIMINAMOS TODOS LOS REQUIRE LOCALES. Ya no son necesarios gracias al servidor web.

export default function App() {
  // === CORRECCIÓN TYPESCRIPT ===
  const [isTfReady, setIsTfReady] = useState<boolean>(false);
  const [model, setModel] = useState<tf.LayersModel | null>(null);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [sysError, setSysError] = useState<string | null>(null);

  useEffect(() => {
    async function setupTF() {
      try {
        console.log("Iniciando TensorFlow...");
        await tf.ready();
        setIsTfReady(true);
        console.log("TensorFlow listo. Cargando modelo...");
        
        // 🚀 LA GRAN MODIFICACIÓN: Descargamos el modelo en tiempo real desde tu PC
        const loadedModel = await tf.loadLayersModel('https://jheremy371-prog.github.io/Generador-de-rostros/assets/model/model.json');
        
        setModel(loadedModel);
        console.log("Cerebro Generador cargado con éxito por Wi-Fi");
      } catch (e: any) { 
        console.error("Error capturado:", e);
        setSysError(e.message || JSON.stringify(e));
      }
    }
    setupTF();
  }, []);

  const generateArt = async () => {
    if (!model) return;
    setIsGenerating(true);
    setSysError(null);

    setTimeout(() => {
      try {
        const base64Image = tf.tidy(() => {
          const noise = tf.randomNormal([1, 100]);
          
          // Hacemos un cast 'as tf.Tensor' porque predict puede devolver un array
          // y TypeScript necesita saber que es un solo Tensor para usar .squeeze()
          const prediction = model.predict(noise) as tf.Tensor; 
          const squeezed = prediction.squeeze(); 
          const normalized = squeezed.add(1).div(2); 
          const rgbPixels = normalized.mul(255).clipByValue(0, 255).cast('int32'); 
          
          const pixelData = rgbPixels.dataSync(); 
          
          const width = 64;
          const height = 64;
          const frameData = Buffer.alloc(width * height * 4);
          
          for (let i = 0; i < width * height; i++) {
            frameData[i * 4 + 0] = pixelData[i * 3 + 0]; 
            frameData[i * 4 + 1] = pixelData[i * 3 + 1]; 
            frameData[i * 4 + 2] = pixelData[i * 3 + 2]; 
            frameData[i * 4 + 3] = 255;                  
          }
          
          const rawImageData = { data: frameData, width: width, height: height };
          const jpegImageData = jpeg.encode(rawImageData, 100);
          
          return `data:image/jpeg;base64,${jpegImageData.data.toString('base64')}`;
        });

        setImageUri(base64Image);
      } catch (e: any) { 
        setSysError(e.message || "Error al generar la imagen");
      } finally {
        setIsGenerating(false);
      }
    }, 50);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>🎨 ArtGen AI</Text>
      
      {/* Panel de Depuración de Errores */}
      {sysError && (
        <ScrollView style={styles.errorBox}>
          <Text style={styles.errorText}>🚨 ERROR REAL: {sysError}</Text>
        </ScrollView>
      )}

      <View style={styles.canvasContainer}>
        {!isTfReady || !model ? (
           <ActivityIndicator size="large" color="#00ffcc" />
        ) : imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.artwork} />
        ) : (
          <Text style={styles.placeholderText}>El lienzo está vacío.</Text>
        )}
      </View>

      <TouchableOpacity 
        style={[styles.button, (!isTfReady || !model || isGenerating) && styles.buttonDisabled]} 
        onPress={generateArt}
        disabled={!isTfReady || !model || isGenerating}
      >
        <Text style={styles.buttonText}>
          {isGenerating ? "Creando..." : "🎨 Generar Nueva Obra"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212', alignItems: 'center', justifyContent: 'center', padding: 20 },
  title: { fontSize: 32, fontWeight: 'bold', color: '#ffffff', marginBottom: 20 },
  errorBox: { width: '100%', maxHeight: 100, backgroundColor: '#ff4444', padding: 10, borderRadius: 10, marginBottom: 20 },
  errorText: { color: 'white', fontWeight: 'bold' },
  canvasContainer: { width: 280, height: 280, backgroundColor: '#1e1e1e', borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginBottom: 40, elevation: 10 },
  artwork: { width: '100%', height: '100%', borderRadius: 20, resizeMode: 'stretch' },
  placeholderText: { color: '#555555', fontStyle: 'italic' },
  button: { backgroundColor: '#00ffcc', paddingVertical: 15, paddingHorizontal: 30, borderRadius: 30, elevation: 3 },
  buttonDisabled: { backgroundColor: '#334444' },
  buttonText: { color: '#121212', fontSize: 18, fontWeight: 'bold' },
});