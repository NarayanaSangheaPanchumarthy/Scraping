import React, { useState, useRef, useEffect } from 'react';
import { Send, Search, MapPin, Bot, User, Loader2 } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { GoogleGenAI, GenerateContentResponse } from '@google/genai';
import { getApiKey } from '../lib/gemini';
import Markdown from 'react-markdown';

interface Message {
  role: 'user' | 'model';
  text: string;
  groundingUrls?: string[];
}

export default function AIChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [useSearch, setUseSearch] = useState(false);
  const [useMaps, setUseMaps] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMessage }]);
    setIsLoading(true);

    try {
      const apiKey = await getApiKey(false); // Free models for these tasks
      const ai = new GoogleGenAI({ apiKey });

      let modelName = 'gemini-3.1-pro-preview';
      let tools: any[] = [];
      let toolConfig: any = undefined;

      // Cannot use both maps and search according to rules, but let's prioritize
      if (useMaps) {
        modelName = 'gemini-2.5-flash';
        tools = [{ googleMaps: {} }];
        // Add geolocation if available
        if ('geolocation' in navigator) {
          try {
            const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
              navigator.geolocation.getCurrentPosition(resolve, reject);
            });
            toolConfig = {
              retrievalConfig: {
                latLng: {
                  latitude: pos.coords.latitude,
                  longitude: pos.coords.longitude
                }
              }
            };
          } catch (e) {
            console.warn('Geolocation denied or failed');
          }
        }
      } else if (useSearch) {
        modelName = 'gemini-3-flash-preview';
        tools = [{ googleSearch: {} }];
      }

      // Build history for context (simplified)
      const historyText = messages.map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`).join('\n');
      const prompt = historyText ? `Previous conversation:\n${historyText}\n\nUser: ${userMessage}` : userMessage;

      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          tools: tools.length > 0 ? tools : undefined,
          toolConfig
        }
      });

      const text = response.text || 'No response';
      
      // Extract grounding URLs
      const groundingUrls: string[] = [];
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (chunks) {
        chunks.forEach((chunk: any) => {
          if (chunk.web?.uri) groundingUrls.push(chunk.web.uri);
          if (chunk.maps?.uri) groundingUrls.push(chunk.maps.uri);
          if (chunk.maps?.placeAnswerSources?.reviewSnippets) {
            chunk.maps.placeAnswerSources.reviewSnippets.forEach((snippet: any) => {
              if (snippet.uri) groundingUrls.push(snippet.uri);
            });
          }
        });
      }

      setMessages(prev => [...prev, { 
        role: 'model', 
        text,
        groundingUrls: groundingUrls.length > 0 ? Array.from(new Set(groundingUrls)) : undefined
      }]);

    } catch (error: any) {
      console.error('Chat error:', error);
      setMessages(prev => [...prev, { role: 'model', text: `Error: ${error.message}` }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto p-4 md:p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">AI Chat</h2>
        <div className="flex gap-2">
          <Button 
            variant={useSearch ? 'default' : 'outline'} 
            size="sm"
            onClick={() => { setUseSearch(!useSearch); setUseMaps(false); }}
            className={useSearch ? 'bg-blue-600 hover:bg-blue-700' : 'border-zinc-700'}
          >
            <Search className="w-4 h-4 mr-2" />
            Web Search
          </Button>
          <Button 
            variant={useMaps ? 'default' : 'outline'} 
            size="sm"
            onClick={() => { setUseMaps(!useMaps); setUseSearch(false); }}
            className={useMaps ? 'bg-green-600 hover:bg-green-700' : 'border-zinc-700'}
          >
            <MapPin className="w-4 h-4 mr-2" />
            Maps
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto bg-zinc-900/50 rounded-xl border border-zinc-800 p-4 mb-4 space-y-6">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-zinc-500 space-y-4">
            <Bot className="w-12 h-12 text-zinc-700" />
            <p>Ask me anything! Enable Web Search or Maps for real-time data.</p>
          </div>
        ) : (
          messages.map((msg, idx) => (
            <div key={idx} className={`flex gap-4 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.role === 'model' && (
                <div className="w-8 h-8 rounded-full bg-purple-600/20 flex items-center justify-center shrink-0">
                  <Bot className="w-5 h-5 text-purple-400" />
                </div>
              )}
              
              <div className={`max-w-[80%] rounded-2xl px-5 py-3 ${
                msg.role === 'user' 
                  ? 'bg-purple-600 text-white rounded-tr-sm' 
                  : 'bg-zinc-800 text-zinc-200 rounded-tl-sm'
              }`}>
                <div className="prose prose-invert max-w-none text-sm">
                  <Markdown>{msg.text}</Markdown>
                </div>
                
                {msg.groundingUrls && msg.groundingUrls.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-zinc-700/50">
                    <p className="text-xs text-zinc-400 mb-2">Sources:</p>
                    <div className="flex flex-wrap gap-2">
                      {msg.groundingUrls.map((url, i) => (
                        <a 
                          key={i} 
                          href={url} 
                          target="_blank" 
                          rel="noreferrer"
                          className="text-xs bg-zinc-900 hover:bg-zinc-700 px-2 py-1 rounded text-blue-400 truncate max-w-[200px]"
                        >
                          {new URL(url).hostname}
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {msg.role === 'user' && (
                <div className="w-8 h-8 rounded-full bg-zinc-700 flex items-center justify-center shrink-0">
                  <User className="w-5 h-5 text-zinc-300" />
                </div>
              )}
            </div>
          ))
        )}
        {isLoading && (
          <div className="flex gap-4 justify-start">
            <div className="w-8 h-8 rounded-full bg-purple-600/20 flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5 text-purple-400" />
            </div>
            <div className="bg-zinc-800 rounded-2xl rounded-tl-sm px-5 py-4 flex items-center">
              <Loader2 className="w-5 h-5 animate-spin text-zinc-400" />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSend} className="flex gap-3">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your message..."
          className="flex-1 bg-zinc-900 border-zinc-800 h-12"
          disabled={isLoading}
        />
        <Button 
          type="submit" 
          disabled={!input.trim() || isLoading}
          className="h-12 px-6 bg-purple-600 hover:bg-purple-700"
        >
          <Send className="w-5 h-5" />
        </Button>
      </form>
    </div>
  );
}
