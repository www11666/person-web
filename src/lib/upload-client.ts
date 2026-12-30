export function uploadFile(endpoint: string, file: File, onProgress: (percent: number) => void): Promise<{ url: string; duplicate?: boolean }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", endpoint);
    xhr.timeout = 180_000;
    xhr.upload.onprogress = event => { if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100)); };
    xhr.onerror = () => reject(new Error("网络连接失败，请检查网络后重试"));
    xhr.ontimeout = () => reject(new Error("上传超时，请重试"));
    xhr.onload = () => {
      try {
        const result = JSON.parse(xhr.responseText);
        if (xhr.status === 401) throw new Error("登录已过期，请在新标签页登录后回来重试");
        if (xhr.status < 200 || xhr.status >= 300 || !result.success || !result.data?.url) throw new Error(result.error || "上传失败，请重试");
        resolve(result.data);
      } catch (error) { reject(error instanceof SyntaxError ? new Error("服务返回异常，请稍后重试") : error); }
    };
    const data = new FormData(); data.append("file", file); xhr.send(data);
  });
}
