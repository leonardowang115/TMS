function logmsg(msg) {
  common.getLogger("********trina_common.js********").info(msg);
}

common.getMonthToMon = function(getMonth){
	var mon = '';
	if (getMonth == 0 || getMonth == '0') {
		mon = '01';
	}else if (getMonth == 1 || getMonth == '1') {
		mon = '02';
	}else if (getMonth == 2 || getMonth == '2') {
		mon = '03';
	}else if (getMonth == 3 || getMonth == '3') {
		mon = '04';
	}else if (getMonth == 4 || getMonth == '4') {
		mon = '05';
	}else if (getMonth == 5 || getMonth == '5') {
		mon = '06';
	}else if (getMonth == 6 || getMonth == '6') {
		mon = '07';
	}else if (getMonth == 7 || getMonth == '7') {
		mon = '08';
	}else if (getMonth == 8 || getMonth == '8') {
		mon = '09';
	}else if (getMonth == 9 || getMonth == '9') {
		mon = '10';
	}else if (getMonth == 10 || getMonth == '10') {
		mon = '11';
	}else if (getMonth == 11 || getMonth == '11') {
		mon = '12';
	}else if (getMonth == 12 || getMonth == '12') {
		throw '时间错误'
	}else {
		throw '时间错误'
	}
	return mon
}

// 去除特殊字符
common.excludeSpecial = function(s){
    if(common.isNull(s)==""){
        return s;
    }
    // 去掉转义字符
    s = s.replace(/[\'\"\\\/\b\f\n\r\t]/g, '');
    // 去掉特殊字符
    //var str="./55~!@#$%^&*()[]{},./-_？~！@#￥%……&*（）{【《》】}，。、";
    s = s.replace(/[\，\。\、\！\￥\……\）\（\【\】\》\《\@\@\？\[\]\.\/\_\,\!\|\~\`\(\)\#\$\%\^\&\*\{\}\:\;\"\L\<\>\?]/g, '');
    return s;
}
common.isNull = function(arg1){
    return arg1!=null ?arg1:"";
}

// 获取年月日
common.getYyMmDd = function($){
  var date = new Date();
  return date.getFullYear().toString().substring(2) + common.getMonthToMon(date.getMonth()) + common.PrefixInteger((date.getDate()),2);
}
// 获取时间字符串年月日时分秒
common.getDateStr = function(dateStr){
  return dateStr.toString().replace('T',' ').split('+')[0].split('.')[0];
}

// 校验车牌
common.checkTruckNo = function(truckNo){
  /*if (_isNullOrEmpty(truckNo)) {
    return false;
  }else if (!/^([京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼使领A-Z]{1}[A-Z]{1}(([0-9]{5}[DF])|([DF]([A-HJ-NP-Z0-9])[0-9]{4})))|([京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼使领A-Z]{1}[A-Z]{1}[A-HJ-NP-Z0-9]{4}[A-HJ-NP-Z0-9挂学警港澳]{1})$/.test(truckNo.toString())) {
    return false;
  }else {
    return true
  }*/
	return true
}

// 校验是否存在特殊字符-不含有@和.号
common.checkSpecialStr = function(str){
  var p = new RegExp("[`~!#$^&*()=|{}':;',\\[\\]<>/?~！#￥……&*（）——|{}【】‘；：”“'。，、？]")
  if(p.test(str)){
    return true
  }else{
    return false
  }
}

common.getDayToDayStr = function(getDayStr){
	var dayStr = '';
	if(getDayStr.length == 1){
		dayStr = '0' + getDayStr;
	}else{
		dayStr = getDayStr;
	}
	return dayStr;
}
common.getNewDayToDayStr = function(date){
	var dayStr = '';
	return date.getFullYear() + '-' +common.getMonthToMon(date.getMonth())+ '-' +common.getDayToDayStr((date.getDate()).toString()) + ' ' +common.getDayToDayStr((date.getHours()).toString()) + ':' +common.getDayToDayStr((date.getMinutes()).toString()) + ':' +common.getDayToDayStr((date.getSeconds()).toString());;
}

//根据图片url获取文件流
var ApplicationException = Java.type("logwire.core.exceptions.ApplicationException");
var Document = Java.type("logwire.web.service.document.Document");
var HttpURLConnection = Java.type("java.net.HttpURLConnection");
var ByteArrayOutputStream = Java.type("java.io.ByteArrayOutputStream");

var InputStream = Java.type("java.io.InputStream");
var Url = Java.type("java.net.URL");
common.getStreamByUrlPath = function(urlpath){
  var url = new Url(urlpath);
  logmsg("=========url========")
  //打开url链接
  var conn = url.openConnection();
  logmsg("=========conn========")
  conn.setDoOutput(true);
  conn.setDoInput(true);
  conn.setConnectTimeout(80000);
  conn.setReadTimeout(80000);
  conn.setUseCaches(false);
  conn.connect();
  //输入流
  // var inStream = conn.getInputStream();
  // var count = conn.getContentLength();
  // var contentType = conn.getContentType();
  //返回
  logmsg("=========return========")
  return conn;
}
