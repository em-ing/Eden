//https://www.xjavascript.com/blog/how-to-run-a-function-in-javascript-every-time-a-variable-changes/
function messagesProxiedConstuctor(init, onChange) {
  const mutatingMethods = [
    "push",
    "pop",
    "shift",
    "unshift",
    "splice",
    "sort",
    "reverse",
  ];

  return new Proxy(init, {
    get(target, prop) {
      const value = target[prop];
      if (typeof value === "function" && mutatingMethods.includes(prop)) {
        return function (...args) {
          const result = value.apply(target, args);
          onChange([...target]);
          return result;
        };
      }
      return value;
    },
  });
}

export { messagesProxiedConstuctor };
