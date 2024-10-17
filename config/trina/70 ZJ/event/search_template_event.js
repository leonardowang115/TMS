function logmsg(msg){
  common.getLogger("********search_template_event.js********").info(msg)
}

// 支架海运费率queryInsert/Update事件
eventHandlers.search_template_before = function ($, event) {
  logmsg("========search_template_before============start=========")
  var header = event.data.data;
  logmsg("======header======" + header);

  var filter_json = header.filter_json;
  logmsg("======filter_json======" + filter_json);
  // header.filter_json.replaceAll("")

  var json_map = common.fromJson(filter_json)
  logmsg("=========json_map==========" + json_map)

  var display = json_map.get("display");
  logmsg("=========display==========" + display)
  if (!_isNullOrEmpty(display)) {
    logmsg("=========_isNullOrEmpty(display)==========" + _isNullOrEmpty(display))
    logmsg("=========display.length==========" + display.length)
    logmsg("=========display.get(0)==========" + display.get(0))

    display.forEach(function(item){
      logmsg("=========item==========" + item)
      logmsg("=========width==========" + item.get("width"))
      if (item.get("width").toString().indexOf("\"") < 0) {
        var width=item.get("width").toString()
        logmsg("=========width==========" + width)
        if (width.indexOf(".")>0){
          width=width.substring(0,width.indexOf("."))
        }
        item.put("width",width)
      }else {
        var width=item.get("width").toString();
        logmsg("=========width2==========" + width)
        if (width.indexOf(".")>0){
          width=width.substring(0,width.indexOf("."))
        }
        item.put("width",width.replaceAll('"\"','"').replaceAll('\"',''));
      }
    })
  }
  logmsg("=========display==222========" + display)
  header.filter_json = common.toJson(json_map)

  logmsg("========search_template_before=============end==========")
}
